import { processOnePendingAnalysis } from '@/lib/analysis/queue';
import { logError } from '@/lib/logger';

declare global {
  // eslint-disable-next-line no-var
  var __clauseiqLocalWorkerStarted: boolean | undefined;
}

export function startLocalAnalysisWorker(): void {
  if (process.env.NODE_ENV === 'production') return;
  if ((process.env.LOCAL_ANALYSIS_WORKER_ENABLED ?? 'true').toLowerCase() !== 'true') return;
  if (globalThis.__clauseiqLocalWorkerStarted) return;

  globalThis.__clauseiqLocalWorkerStarted = true;
  const intervalMs = Math.max(500, parseInt(process.env.LOCAL_ANALYSIS_WORKER_INTERVAL_MS ?? '2000', 10));
  setInterval(() => {
    processOnePendingAnalysis().catch((err) => {
      logError('Local analysis worker tick failed', { error: String(err) });
    });
  }, intervalMs);
}
