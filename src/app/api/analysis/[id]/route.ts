import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db, analyses, documents, findings } from '@/lib/db';
import { eq } from 'drizzle-orm';
import { processPendingAnalysisById } from '@/lib/analysis/queue';
import { logError } from '@/lib/logger';
import {
  buildDealBreakerAlerts,
  buildPrioritizedActions,
  getPlaybook,
  listPlaybooks,
  parseRiskThresholds,
} from '@/lib/analysis/playbooks';
import { buildRedlineBlocks, buildRedlineText } from '@/lib/analysis/redlines';

const NUDGE_INTERVAL_MS = Math.max(3000, parseInt(process.env.ANALYSIS_NUDGE_INTERVAL_MS ?? '7000', 10));
const lastNudgeByAnalysisId = new Map<string, number>();
const NUDGE_MAP_TTL_MS = 60 * 60 * 1000;
const NUDGE_MAP_MAX_ENTRIES = 5000;

function normalizeSeverity(value: string): 'high' | 'medium' | 'low' {
  if (value === 'high' || value === 'low') return value;
  return 'medium';
}

function cleanupNudgeMap(now: number): void {
  if (lastNudgeByAnalysisId.size <= NUDGE_MAP_MAX_ENTRIES) return;
  lastNudgeByAnalysisId.forEach((ts, analysisId) => {
    if (now - ts > NUDGE_MAP_TTL_MS) {
      lastNudgeByAnalysisId.delete(analysisId);
    }
  });
}

function buildNegotiationBullets(
  findingsList: Array<{ clauseType: string; recommendation: string | null; severity: string }>
): string[] {
  return findingsList
    .filter((f) => f.recommendation && f.severity !== 'low')
    .map((f) => `• ${f.clauseType.replace(/_/g, ' ')}: ${f.recommendation}`);
}

export async function GET(
  req: Request,
  { params }: { params: { id: string } }
) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  }
  const id = params.id;
  if (!id) {
    return NextResponse.json({ message: 'Bad request' }, { status: 400 });
  }

  const [analysis] = await db.select().from(analyses).where(eq(analyses.id, id)).limit(1);
  if (!analysis) {
    return NextResponse.json({ message: 'Analysis not found' }, { status: 404 });
  }

  const [doc] = await db.select().from(documents).where(eq(documents.id, analysis.documentId)).limit(1);
  if (!doc || doc.userId !== session.user.id) {
    return NextResponse.json({ message: 'Not found' }, { status: 404 });
  }

  if (analysis.status === 'pending') {
    const now = Date.now();
    cleanupNudgeMap(now);
    const lastNudge = lastNudgeByAnalysisId.get(id) ?? 0;
    if (now - lastNudge >= NUDGE_INTERVAL_MS) {
      lastNudgeByAnalysisId.set(id, now);
      processPendingAnalysisById(id).catch((err) => {
        logError('Analysis poll-triggered dispatch failed', { analysisId: id, error: String(err) });
      });
    }
  } else if (analysis.status === 'completed' || analysis.status === 'failed') {
    lastNudgeByAnalysisId.delete(id);
  }

  const findingsList = await db.select().from(findings).where(eq(findings.analysisId, id));
  const url = new URL(req.url);
  const playbook = getPlaybook(url.searchParams.get('playbook'));
  const thresholds = parseRiskThresholds(
    url.searchParams.get('thresholdHigh'),
    url.searchParams.get('thresholdMedium'),
    playbook,
  );
  const normalizedFindings = findingsList.map((f) => ({
    clauseType: f.clauseType,
    severity: normalizeSeverity(f.severity),
    recommendation: f.recommendation,
    snippet: f.snippet,
  }));
  const dealBreakerAlerts = buildDealBreakerAlerts(normalizedFindings, playbook);
  const prioritizedActions = buildPrioritizedActions(normalizedFindings, playbook);
  const redlineBlocks = buildRedlineBlocks(normalizedFindings);
  const riskScore = analysis.riskScore;
  const riskBand =
    riskScore == null
      ? null
      : riskScore >= thresholds.high
        ? 'high'
        : riskScore >= thresholds.medium
          ? 'medium'
          : 'low';

  const payload = {
    status: analysis.status,
    errorMessage: analysis.errorMessage ?? undefined,
    riskScore,
    riskLabel:
      riskScore != null
        ? riskScore <= 33
          ? 'Low'
          : riskScore <= 66
            ? 'Medium'
            : 'High'
        : null,
    summary: analysis.summary,
    filename: doc.filename,
    playbook: {
      selected: playbook,
      available: listPlaybooks(),
    },
    thresholds,
    riskBand,
    dealBreakerAlerts,
    prioritizedActions,
    redlineBlocks,
    findings: findingsList.map((f) => ({
      id: f.id,
      clauseType: f.clauseType,
      severity: f.severity,
      snippet: f.snippet,
      page: f.page,
      lineStart: f.startChar,
      lineEnd: f.endChar,
      recommendation: f.recommendation,
      redlineDraft: buildRedlineText({
        clauseType: f.clauseType,
        severity: normalizeSeverity(f.severity),
        recommendation: f.recommendation,
      }),
    })),
    negotiationBullets: buildNegotiationBullets(findingsList),
  };

  return NextResponse.json(payload);
}
