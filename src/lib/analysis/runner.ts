import { db, analyses, documents, findings, subscriptions, users } from '@/lib/db';
import { eq } from 'drizzle-orm';
import { getObjectBuffer } from '@/lib/s3';
import { extractText } from '@/lib/analysis/extract';
import { detectClauses } from '@/lib/analysis/clauses';
import { computeRiskScore } from '@/lib/analysis/scoring';
import { getPlanLimits, normalizePlan } from '@/lib/limits';
import { isAdminEmail } from '@/lib/admin';

const MAX_ATTEMPTS = Math.max(1, parseInt(process.env.ANALYSIS_MAX_ATTEMPTS ?? '3', 10));

function sanitizeForDb(value: string | null | undefined): string | null {
  if (value == null) return null;
  return value.replace(/\u0000/g, '').trim();
}

function locateLineRange(text: string, evidence: string | null | undefined): { lineStart: number; lineEnd: number } | null {
  const needle = sanitizeForDb(evidence);
  if (!needle) return null;
  const haystack = text;
  const idx = haystack.toLowerCase().indexOf(needle.toLowerCase());
  if (idx === -1) return null;
  const endIdx = idx + needle.length;
  const lineStart = haystack.slice(0, idx).split('\n').length;
  const lineEnd = haystack.slice(0, endIdx).split('\n').length;
  return { lineStart, lineEnd };
}

async function markRetryableFailure(analysisId: string, attemptCount: number, message: string): Promise<void> {
  const exhausted = attemptCount >= MAX_ATTEMPTS;
  await db
    .update(analyses)
    .set({
      status: exhausted ? 'failed' : 'pending',
      errorMessage: exhausted
        ? `${message} (failed after ${attemptCount} attempts)`
        : `${message} (will retry; attempt ${attemptCount}/${MAX_ATTEMPTS})`,
      updatedAt: new Date(),
      completedAt: exhausted ? new Date() : null,
    })
    .where(eq(analyses.id, analysisId));
}

export async function runAnalysisJob(analysisId: string): Promise<void> {
  const [row] = await db.select().from(analyses).where(eq(analyses.id, analysisId)).limit(1);
  if (!row) return;

  const [doc] = await db.select().from(documents).where(eq(documents.id, row.documentId)).limit(1);
  if (!doc) {
    await db.update(analyses).set({ status: 'failed', errorMessage: 'Document not found', updatedAt: new Date(), completedAt: new Date() }).where(eq(analyses.id, analysisId));
    return;
  }

  let text: string;
  let pageCount: number;
  try {
    const buffer = await getObjectBuffer(doc.storageKey);
    const result = await extractText(buffer, doc.mimeType);
    text = sanitizeForDb(result.text) ?? '';
    pageCount = result.pages;
  } catch (e) {
    const { logError } = await import('@/lib/logger');
    logError('Extract failed', { analysisId, error: String(e) });
    await markRetryableFailure(analysisId, row.attemptCount, 'Text extraction failed');
    return;
  }

  await db.update(documents).set({ pages: pageCount }).where(eq(documents.id, doc.id));

  const [sub] = await db.select().from(subscriptions).where(eq(subscriptions.userId, doc.userId)).limit(1);
  const [docOwner] = await db.select({ email: users.email }).from(users).where(eq(users.id, doc.userId)).limit(1);
  const isAdmin = isAdminEmail(docOwner?.email);
  const plan = normalizePlan(sub?.plan, sub?.status);
  const maxPages = getPlanLimits(plan).maxPages;
  if (!isAdmin && pageCount > maxPages) {
    await db.update(analyses).set({
      status: 'failed',
      errorMessage: `Document has ${pageCount} pages; your plan allows max ${maxPages} pages.`,
      updatedAt: new Date(),
      completedAt: new Date(),
    }).where(eq(analyses.id, analysisId));
    return;
  }

  await db.update(analyses).set({ status: 'analyzing', updatedAt: new Date() }).where(eq(analyses.id, analysisId));

  let clauseFindings: Array<{ clauseType: string; riskLevel: string; evidence: string; explanation: string; negotiationSuggestion: string; page?: number }>;
  try {
    clauseFindings = await detectClauses(text, {
      provider: row.llmProvider ?? 'openai',
      model: row.llmModel ?? undefined,
    });
  } catch (e) {
    const { logError } = await import('@/lib/logger');
    logError('Clause detection failed', { analysisId, error: String(e) });
    await markRetryableFailure(analysisId, row.attemptCount, 'Analysis failed');
    return;
  }

  const { score, label } = computeRiskScore(clauseFindings);
  const summary = clauseFindings.length
    ? `Found ${clauseFindings.length} clause(s) of interest. Risk score ${score}/100 (${label}).`
    : 'No standard risk clauses were clearly identified.';

  await db.delete(findings).where(eq(findings.analysisId, analysisId));

  if (clauseFindings.length > 0) {
    await db.insert(findings).values(
      clauseFindings.map((f) => {
        const lineRange = locateLineRange(text, f.evidence);
        return {
          analysisId,
          clauseType: sanitizeForDb(f.clauseType)?.slice(0, 64) || 'other',
          severity: f.riskLevel === 'high' ? 'high' : f.riskLevel === 'low' ? 'low' : 'medium',
          snippet: sanitizeForDb(f.evidence)?.slice(0, 2000) || '',
          page: f.page ?? null,
          // start_char/end_char reused for line references in MVP result rendering.
          startChar: lineRange?.lineStart ?? null,
          endChar: lineRange?.lineEnd ?? null,
          recommendation: sanitizeForDb(f.negotiationSuggestion),
        };
      })
    );
  }

  await db
    .update(analyses)
    .set({
      status: 'completed',
      riskScore: score,
      summary: sanitizeForDb(summary),
      updatedAt: new Date(),
      completedAt: new Date(),
    })
    .where(eq(analyses.id, analysisId));
}
