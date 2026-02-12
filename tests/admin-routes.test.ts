import { beforeEach, describe, expect, it, vi } from 'vitest';

const getServerSessionMock = vi.fn();
const processOnePendingAnalysisMock = vi.fn();
const runRetentionCleanupMock = vi.fn();
const isAdminEmailMock = vi.fn();

vi.mock('next-auth', () => ({
  getServerSession: getServerSessionMock,
}));

vi.mock('@/lib/auth', () => ({
  authOptions: {},
}));

vi.mock('@/lib/admin', () => ({
  isAdminEmail: isAdminEmailMock,
}));

vi.mock('@/lib/analysis/queue', () => ({
  processOnePendingAnalysis: processOnePendingAnalysisMock,
}));

vi.mock('@/lib/retention', () => ({
  runRetentionCleanup: runRetentionCleanupMock,
}));

vi.mock('@/lib/logger', () => ({
  logError: vi.fn(),
}));

describe('admin job routes', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getServerSessionMock.mockResolvedValue({ user: { email: 'admin@example.com' } });
    isAdminEmailMock.mockReturnValue(true);
  });

  it('denies non-admin dispatch access', async () => {
    isAdminEmailMock.mockReturnValueOnce(false);
    const { POST } = await import('@/app/api/admin/jobs/analysis/dispatch/route');
    const res = await POST(new Request('http://localhost/api/admin/jobs/analysis/dispatch', { method: 'POST' }));
    expect(res.status).toBe(401);
  });

  it('dispatches pending jobs for admin', async () => {
    processOnePendingAnalysisMock
      .mockResolvedValueOnce({ processed: true, analysisId: 'a1', requeued: 0, exhausted: 0 })
      .mockResolvedValueOnce({ processed: false, requeued: 0, exhausted: 0 });

    const { POST } = await import('@/app/api/admin/jobs/analysis/dispatch/route');
    const res = await POST(
      new Request('http://localhost/api/admin/jobs/analysis/dispatch', {
        method: 'POST',
        body: JSON.stringify({ maxJobs: 3 }),
      }),
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.processed).toBe(1);
    expect(json.processedIds).toEqual(['a1']);
  });

  it('runs retention cleanup for admin', async () => {
    runRetentionCleanupMock.mockResolvedValueOnce({ deleted: 2, failed: 0 });
    const { POST } = await import('@/app/api/admin/jobs/retention/cleanup/route');
    const res = await POST(
      new Request('http://localhost/api/admin/jobs/retention/cleanup', {
        method: 'POST',
        body: JSON.stringify({ dryRun: true }),
      }),
    );
    expect(res.status).toBe(200);
    expect(runRetentionCleanupMock).toHaveBeenCalledWith(true);
  });
});
