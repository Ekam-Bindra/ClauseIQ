import { describe, it, expect, vi, beforeEach } from 'vitest';

const executeMock = vi.fn();
const runAnalysisJobMock = vi.fn();

vi.mock('@/lib/db', () => ({
  db: {
    execute: executeMock,
  },
  analyses: {},
}));

vi.mock('@/lib/analysis/runner', () => ({
  runAnalysisJob: runAnalysisJobMock,
}));

describe('analysis queue processing', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns no work when nothing is claimable', async () => {
    executeMock
      .mockResolvedValueOnce([]) // requeue
      .mockResolvedValueOnce([]) // exhausted
      .mockResolvedValueOnce([]); // claim

    const { processOnePendingAnalysis } = await import('@/lib/analysis/queue');
    const result = await processOnePendingAnalysis();

    expect(result.processed).toBe(false);
    expect(result.requeued).toBe(0);
    expect(result.exhausted).toBe(0);
    expect(runAnalysisJobMock).not.toHaveBeenCalled();
  });

  it('claims and runs a pending analysis', async () => {
    executeMock
      .mockResolvedValueOnce([{ id: 'stale-1' }]) // requeue
      .mockResolvedValueOnce([{ id: 'old-1' }, { id: 'old-2' }]) // exhausted
      .mockResolvedValueOnce([{ id: 'analysis-123' }]); // claim
    runAnalysisJobMock.mockResolvedValueOnce(undefined);

    const { processOnePendingAnalysis } = await import('@/lib/analysis/queue');
    const result = await processOnePendingAnalysis();

    expect(result).toEqual({
      processed: true,
      analysisId: 'analysis-123',
      requeued: 1,
      exhausted: 2,
    });
    expect(runAnalysisJobMock).toHaveBeenCalledWith('analysis-123');
  });

  it('processes a specific pending analysis id when claim succeeds', async () => {
    executeMock.mockResolvedValueOnce([{ id: 'analysis-xyz' }]);
    runAnalysisJobMock.mockResolvedValueOnce(undefined);

    const { processPendingAnalysisById } = await import('@/lib/analysis/queue');
    const processed = await processPendingAnalysisById('analysis-xyz');

    expect(processed).toBe(true);
    expect(runAnalysisJobMock).toHaveBeenCalledWith('analysis-xyz');
  });

  it('does not run job when specific analysis id is not claimable', async () => {
    executeMock.mockResolvedValueOnce([]);

    const { processPendingAnalysisById } = await import('@/lib/analysis/queue');
    const processed = await processPendingAnalysisById('analysis-xyz');

    expect(processed).toBe(false);
    expect(runAnalysisJobMock).not.toHaveBeenCalled();
  });
});
