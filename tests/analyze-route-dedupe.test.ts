import { beforeEach, describe, expect, it, vi } from 'vitest';

const getServerSessionMock = vi.fn();
const checkAnalyzeLimitMock = vi.fn();
const enqueueAnalysisMock = vi.fn();
const processPendingAnalysisByIdMock = vi.fn();
const processOnePendingAnalysisMock = vi.fn();
const isAdminEmailMock = vi.fn();
const enforceTrustedOriginMock = vi.fn();
const startLocalAnalysisWorkerMock = vi.fn();
const selectMock = vi.fn();

function makeSelectBuilder(rows: unknown[]) {
  const whereObj = {
    limit: async () => rows,
    orderBy: () => ({
      limit: async () => rows,
    }),
  };
  return {
    from: () => ({
      where: () => whereObj,
    }),
  };
}

vi.mock('next-auth', () => ({
  getServerSession: getServerSessionMock,
}));

vi.mock('@/lib/ratelimit', () => ({
  checkAnalyzeLimit: checkAnalyzeLimitMock,
}));

vi.mock('@/lib/analysis/queue', () => ({
  enqueueAnalysis: enqueueAnalysisMock,
  processPendingAnalysisById: processPendingAnalysisByIdMock,
  processOnePendingAnalysis: processOnePendingAnalysisMock,
}));

vi.mock('@/lib/admin', () => ({
  isAdminEmail: isAdminEmailMock,
}));

vi.mock('@/lib/security/origin', () => ({
  enforceTrustedOrigin: enforceTrustedOriginMock,
}));

vi.mock('@/lib/analysis/local-worker', () => ({
  startLocalAnalysisWorker: startLocalAnalysisWorkerMock,
}));

vi.mock('@/lib/db', () => ({
  db: { select: selectMock },
  documents: { id: 'id', userId: 'user_id' },
  analyses: { id: 'id', status: 'status', documentId: 'document_id', llmProvider: 'llm_provider', llmModel: 'llm_model', createdAt: 'created_at' },
}));

describe('POST /api/analyze dedupe', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    enforceTrustedOriginMock.mockReturnValue(null);
    getServerSessionMock.mockResolvedValue({ user: { id: 'u1', email: 'u1@example.com' } });
    isAdminEmailMock.mockReturnValue(false);
    checkAnalyzeLimitMock.mockResolvedValue({ ok: true });
  });

  it('reuses latest non-failed analysis for same document', async () => {
    selectMock
      .mockReturnValueOnce(makeSelectBuilder([{ id: 'doc1', userId: 'u1' }]))
      .mockReturnValueOnce(makeSelectBuilder([{ id: 'analysis-existing', status: 'pending' }]));

    const { POST } = await import('@/app/api/analyze/route');
    const req = new Request('http://localhost/api/analyze', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ documentId: 'doc1' }),
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json).toMatchObject({ analysisId: 'analysis-existing', reused: true, status: 'pending' });
    expect(enqueueAnalysisMock).not.toHaveBeenCalled();
  });
});
