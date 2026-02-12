import { beforeEach, describe, expect, it, vi } from 'vitest';

const getServerSessionMock = vi.fn();
const enforceTrustedOriginMock = vi.fn();
const processPendingAnalysisByIdMock = vi.fn();
const logErrorMock = vi.fn();
const selectMock = vi.fn();
const updateSetMock = vi.fn();
const updateWhereMock = vi.fn();
const updateMock = vi.fn(() => ({ set: updateSetMock }));

function makeSelectBuilder(rows: unknown[]) {
  return {
    from: () => ({
      where: () => ({
        limit: async () => rows,
      }),
    }),
  };
}

vi.mock('next-auth', () => ({
  getServerSession: getServerSessionMock,
}));

vi.mock('@/lib/security/origin', () => ({
  enforceTrustedOrigin: enforceTrustedOriginMock,
}));

vi.mock('@/lib/analysis/queue', () => ({
  processPendingAnalysisById: processPendingAnalysisByIdMock,
}));

vi.mock('@/lib/logger', () => ({
  logError: logErrorMock,
}));

vi.mock('@/lib/db', () => ({
  db: { select: selectMock, update: updateMock },
  analyses: { id: 'id', documentId: 'document_id' },
  documents: { id: 'id', userId: 'user_id' },
}));

describe('POST /api/analysis/:id/retry', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    enforceTrustedOriginMock.mockReturnValue(null);
    getServerSessionMock.mockResolvedValue({ user: { id: 'u1' } });
    processPendingAnalysisByIdMock.mockResolvedValue(true);
    updateSetMock.mockReturnValue({ where: updateWhereMock });
    updateWhereMock.mockResolvedValue(undefined);
  });

  it('requeues failed analysis owned by requester', async () => {
    selectMock
      .mockReturnValueOnce(makeSelectBuilder([{ id: 'a1', documentId: 'd1', status: 'failed' }]))
      .mockReturnValueOnce(makeSelectBuilder([{ id: 'd1', userId: 'u1' }]));

    const { POST } = await import('@/app/api/analysis/[id]/retry/route');
    const res = await POST(new Request('http://localhost/api/analysis/a1/retry', { method: 'POST' }), {
      params: { id: 'a1' },
    });

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json).toMatchObject({ analysisId: 'a1', status: 'pending', retried: true });
    expect(processPendingAnalysisByIdMock).toHaveBeenCalledWith('a1');
  });
});
