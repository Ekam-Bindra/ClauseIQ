import { describe, it, expect } from 'vitest';

const runLive = process.env.RUN_LIVE_TESTS === '1';

describe('live health check', () => {
  it('returns ok when DB is reachable (or route is loadable in non-live mode)', async () => {
    const { GET } = await import('@/app/api/health/route');
    if (!runLive) {
      expect(typeof GET).toBe('function');
      return;
    }
    const res = await GET();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.status).toBe('ok');
  });
});
