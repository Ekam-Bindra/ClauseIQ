import { beforeEach, describe, expect, it, vi } from 'vitest';

const executeMock = vi.fn();

vi.mock('@/lib/db', () => ({
  db: {
    execute: executeMock,
  },
}));

describe('metrics route auth + payload', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NODE_ENV = 'production';
    process.env.METRICS_API_KEY = 'metrics-key';
  });

  it('rejects unauthorized requests', async () => {
    const { GET } = await import('@/app/api/metrics/route');
    const res = await GET(new Request('http://localhost/api/metrics'));
    expect(res.status).toBe(401);
  });

  it('returns metrics payload for authorized requests', async () => {
    executeMock
      .mockResolvedValueOnce([{ count: 5 }])
      .mockResolvedValueOnce([{ total: 4, avg_seconds: 12.5 }])
      .mockResolvedValueOnce([{ status: 'completed', count: 4 }, { status: 'failed', count: 1 }]);

    const { GET } = await import('@/app/api/metrics/route');
    const res = await GET(
      new Request('http://localhost/api/metrics', {
        headers: { Authorization: 'Bearer metrics-key' },
      }),
    );
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.uploads24h).toBe(5);
    expect(json.totalCompleted24h).toBe(4);
    expect(json.avgAnalysisSeconds24h).toBe(12.5);
    expect(json.statuses).toEqual([
      { status: 'completed', count: 4 },
      { status: 'failed', count: 1 },
    ]);
  });
});
