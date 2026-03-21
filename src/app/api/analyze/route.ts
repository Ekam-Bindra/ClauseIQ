import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db, analyses, documents } from '@/lib/db';
import { and, desc, eq } from 'drizzle-orm';
import { checkAnalyzeLimit } from '@/lib/ratelimit';
import { enqueueAnalysis, processOnePendingAnalysis, processPendingAnalysisById } from '@/lib/analysis/queue';
import { logError } from '@/lib/logger';
import { isAdminEmail } from '@/lib/admin';
import { startLocalAnalysisWorker } from '@/lib/analysis/local-worker';
import { enforceTrustedOrigin } from '@/lib/security/origin';
import { normalizeSelection } from '@/lib/analysis/model-selection';

export async function POST(req: Request) {
  const originErr = enforceTrustedOrigin(req);
  if (originErr) return originErr;

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  }
  const isAdmin = isAdminEmail(session.user.email);
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || req.headers.get('x-real-ip') || 'unknown';
  if (!isAdmin) {
    const limit = await checkAnalyzeLimit(session.user.id, ip);
    if (!limit.ok) {
      return NextResponse.json(
        { message: `Too many analysis requests. Try again in ${limit.retryAfter ?? 60} seconds.` },
        { status: 429, headers: { 'Retry-After': String(limit.retryAfter ?? 60) } }
      );
    }
  }
  let body: { documentId: string; force?: boolean; options?: { llm?: { provider?: string; model?: string } } };
  try {
    body = await req.json();
    if (!body?.documentId) throw new Error('documentId required');
  } catch {
    return NextResponse.json({ message: 'Invalid body' }, { status: 400 });
  }

  const llm = normalizeSelection(body.options?.llm);

  const [doc] = await db.select().from(documents).where(eq(documents.id, body.documentId)).limit(1);
  if (!doc || doc.userId !== session.user.id) {
    return NextResponse.json({ message: 'Document not found' }, { status: 404 });
  }

  if (!body.force) {
    const [existing] = await db
      .select({ id: analyses.id, status: analyses.status })
      .from(analyses)
      .where(
        and(
          eq(analyses.documentId, doc.id),
          eq(analyses.llmProvider, llm.provider),
          eq(analyses.llmModel, llm.model),
        ),
      )
      .orderBy(desc(analyses.createdAt))
      .limit(1);

    if (existing && existing.status !== 'failed') {
      return NextResponse.json({ analysisId: existing.id, reused: true, status: existing.status });
    }
  }

  let analysisId: string;
  try {
    analysisId = await enqueueAnalysis(doc.id, llm.provider, llm.model);
  } catch {
    return NextResponse.json({ message: 'Failed to create analysis' }, { status: 500 });
  }

  startLocalAnalysisWorker();

  // Prioritize newly enqueued job while capping API latency for the caller.
  const dispatchPromise = processPendingAnalysisById(analysisId)
    .catch((err) => {
      logError('Targeted analysis dispatch failed', { error: String(err), analysisId });
      return false;
    })
    .then((processed) => {
      if (processed) return;
      return processOnePendingAnalysis().catch((err) => {
        logError('Opportunistic analysis dispatch failed', { error: String(err), analysisId });
      });
    });
  await Promise.race([
    dispatchPromise,
    new Promise((resolve) => setTimeout(resolve, 800)),
  ]);

  return NextResponse.json({ analysisId, llm });
}
