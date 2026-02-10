import { beforeEach, describe, expect, it, vi } from 'vitest';

const processOnePendingAnalysisMock = vi.fn();
const runRetentionCleanupMock = vi.fn();
const logErrorMock = vi.fn();

vi.mock('@/lib/analysis/queue', () => ({
  processOnePendingAnalysis: processOnePendingAnalysisMock,
}));

vi.mock('@/lib/retention', () => ({
  runRetentionCleanup: runRetentionCleanupMock,
}));

vi.mock('@/lib/logger', () => ({
  logError: logErrorMock,
}));

describe('job routes auth and execution', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.CRON_SECRET = 'cron-secret';
    process.env.NODE_ENV = 'production';
  });

  it('rejects unauthorized analysis dispatch requests', async () => {
    const { POST } = await import('@/app/api/jobs/analysis/dispatch/route');
    const res = await POST(new Request('http://localhost/api/jobs/analysis/dispatch', { method: 'POST' }));
    expect(res.status).toBe(401);
  });

  it('processes analysis dispatch with bearer secret', async () => {
    processOnePendingAnalysisMock
      .mockResolvedValueOnce({ processed: true, analysisId: 'a1', requeued: 1, exhausted: 0 })
      .mockResolvedValueOnce({ processed: false, requeued: 0, exhausted: 0 });

    const { POST } = await import('@/app/api/jobs/analysis/dispatch/route');
    const res = await POST(
      new Request('http://localhost/api/jobs/analysis/dispatch?maxJobs=3', {
        method: 'POST',
        headers: { Authorization: 'Bearer cron-secret' },
      }),
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.processed).toBe(1);
    expect(json.processedIds).toEqual(['a1']);
  });

  it('rejects unauthorized retention cleanup requests', async () => {
    const { POST } = await import('@/app/api/jobs/retention/cleanup/route');
    const res = await POST(new Request('http://localhost/api/jobs/retention/cleanup', { method: 'POST' }));
    expect(res.status).toBe(401);
  });

  it('runs retention cleanup with cron header', async () => {
    runRetentionCleanupMock.mockResolvedValueOnce({ deleted: 3, failed: 1 });
    const { POST } = await import('@/app/api/jobs/retention/cleanup/route');
    const res = await POST(
      new Request('http://localhost/api/jobs/retention/cleanup?dryRun=1', {
        method: 'POST',
        headers: { 'x-cron-secret': 'cron-secret' },
      }),
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(runRetentionCleanupMock).toHaveBeenCalledWith(true);
    expect(json.deleted).toBe(3);
    expect(json.failed).toBe(1);
  });
});
