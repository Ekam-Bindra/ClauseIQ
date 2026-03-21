import { db, analyses } from '@/lib/db';
import { runAnalysisJob } from '@/lib/analysis/runner';
import { sql } from 'drizzle-orm';

const STALE_MINUTES = parseInt(process.env.ANALYSIS_STALE_MINUTES ?? '15', 10);
const MAX_ATTEMPTS = parseInt(process.env.ANALYSIS_MAX_ATTEMPTS ?? '3', 10);

export async function requeueStaleAnalyses(): Promise<number> {
  const result = await db.execute(sql`
    update analyses
    set status = 'pending',
        updated_at = now(),
        error_message = coalesce(error_message, 'Job stalled and was requeued automatically.')
    where status in ('extracting', 'analyzing')
      and updated_at < (now() - (${STALE_MINUTES} * interval '1 minute'))
      and attempt_count < ${MAX_ATTEMPTS}
    returning id
  `);
  return result.length;
}

async function failExhaustedPending(): Promise<number> {
  const result = await db.execute(sql`
    update analyses
    set status = 'failed',
        updated_at = now(),
        completed_at = now(),
        error_message = coalesce(error_message, 'Analysis failed after maximum retry attempts.')
    where status = 'pending'
      and attempt_count >= ${MAX_ATTEMPTS}
    returning id
  `);
  return result.length;
}

export async function claimNextPendingAnalysis(): Promise<string | null> {
  const result = await db.execute(sql`
    with next_job as (
      select id
      from analyses
      where status = 'pending'
        and attempt_count < ${MAX_ATTEMPTS}
      order by created_at asc
      for update skip locked
      limit 1
    )
    update analyses a
    set status = 'extracting',
        attempt_count = a.attempt_count + 1,
        updated_at = now(),
        error_message = null
    from next_job
    where a.id = next_job.id
    returning a.id
  `);
  const row = result[0] as { id?: string } | undefined;
  return row?.id ?? null;
}

async function claimPendingAnalysisById(analysisId: string): Promise<boolean> {
  const result = await db.execute(sql`
    update analyses
    set status = 'extracting',
        attempt_count = attempt_count + 1,
        updated_at = now(),
        error_message = null
    where id = ${analysisId}
      and status = 'pending'
      and attempt_count < ${MAX_ATTEMPTS}
    returning id
  `);
  return result.length > 0;
}

export async function processClaimedAnalysis(analysisId: string): Promise<void> {
  await runAnalysisJob(analysisId);
}

export async function processPendingAnalysisById(analysisId: string): Promise<boolean> {
  const claimed = await claimPendingAnalysisById(analysisId);
  if (!claimed) return false;
  await processClaimedAnalysis(analysisId);
  return true;
}

export async function processOnePendingAnalysis(): Promise<{ processed: boolean; analysisId?: string; requeued: number; exhausted: number }> {
  const [requeued, exhausted] = await Promise.all([requeueStaleAnalyses(), failExhaustedPending()]);
  const analysisId = await claimNextPendingAnalysis();
  if (!analysisId) return { processed: false, requeued, exhausted };
  await processClaimedAnalysis(analysisId);
  return { processed: true, analysisId, requeued, exhausted };
}

export async function enqueueAnalysis(documentId: string, llmProvider: string, llmModel: string): Promise<string> {
  const [analysis] = await db
    .insert(analyses)
    .values({ documentId, status: 'pending', llmProvider, llmModel, updatedAt: new Date() })
    .returning({ id: analyses.id });
  if (!analysis?.id) throw new Error('Failed to create analysis');
  return analysis.id;
}
