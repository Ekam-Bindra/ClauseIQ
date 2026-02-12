import { beforeEach, describe, expect, it, vi } from 'vitest';

const selectMock = vi.fn();
const updatePayloads: Array<Record<string, unknown>> = [];
const updateWhereMock = vi.fn(async () => undefined);
const updateSetMock = vi.fn((payload: Record<string, unknown>) => {
  updatePayloads.push(payload);
  return { where: updateWhereMock };
});
const updateMock = vi.fn(() => ({ set: updateSetMock }));
const getObjectBufferMock = vi.fn();
const extractTextMock = vi.fn();
const detectClausesMock = vi.fn();
const logErrorMock = vi.fn();

function makeSelectBuilder(rows: unknown[]) {
  return {
    from: () => ({
      where: () => ({
        limit: async () => rows,
      }),
    }),
  };
}

vi.mock('@/lib/db', () => ({
  db: { select: selectMock, update: updateMock, delete: vi.fn(), insert: vi.fn() },
  analyses: { id: 'id' },
  documents: { id: 'id', userId: 'userId' },
  findings: { analysisId: 'analysisId' },
  subscriptions: { userId: 'userId', plan: 'plan', status: 'status' },
  users: { id: 'id', email: 'email' },
}));

vi.mock('@/lib/s3', () => ({
  getObjectBuffer: getObjectBufferMock,
}));

vi.mock('@/lib/analysis/extract', () => ({
  extractText: extractTextMock,
}));

vi.mock('@/lib/analysis/clauses', () => ({
  detectClauses: detectClausesMock,
}));

vi.mock('@/lib/logger', () => ({
  logError: logErrorMock,
}));

vi.mock('@/lib/admin', () => ({
  isAdminEmail: () => false,
}));

vi.mock('@/lib/limits', () => ({
  getPlanLimits: () => ({ maxPages: 10 }),
  normalizePlan: () => 'free',
}));

vi.mock('drizzle-orm', () => ({
  eq: () => ({}),
}));

describe('analysis runner retry behavior', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    updatePayloads.length = 0;
  });

  it('requeues retryable extraction failure before max attempts', async () => {
    process.env.ANALYSIS_MAX_ATTEMPTS = '3';
    selectMock
      .mockReturnValueOnce(makeSelectBuilder([{ id: 'a1', documentId: 'd1', attemptCount: 1 }]))
      .mockReturnValueOnce(makeSelectBuilder([{ id: 'd1', userId: 'u1', storageKey: 's1', mimeType: 'application/pdf' }]));
    getObjectBufferMock.mockRejectedValueOnce(new Error('s3 down'));

    const { runAnalysisJob } = await import('@/lib/analysis/runner');
    await runAnalysisJob('a1');

    const failureUpdate = updatePayloads.find((p) => p.errorMessage);
    expect(failureUpdate?.status).toBe('pending');
    expect(String(failureUpdate?.errorMessage)).toContain('will retry');
    expect(failureUpdate?.completedAt).toBeNull();
  });

  it('marks retryable extraction failure as failed when attempts exhausted', async () => {
    process.env.ANALYSIS_MAX_ATTEMPTS = '3';
    selectMock
      .mockReturnValueOnce(makeSelectBuilder([{ id: 'a1', documentId: 'd1', attemptCount: 3 }]))
      .mockReturnValueOnce(makeSelectBuilder([{ id: 'd1', userId: 'u1', storageKey: 's1', mimeType: 'application/pdf' }]));
    getObjectBufferMock.mockRejectedValueOnce(new Error('s3 down'));

    const { runAnalysisJob } = await import('@/lib/analysis/runner');
    await runAnalysisJob('a1');

    const failureUpdate = updatePayloads.find((p) => p.errorMessage);
    expect(failureUpdate?.status).toBe('failed');
    expect(String(failureUpdate?.errorMessage)).toContain('failed after');
  });
});
