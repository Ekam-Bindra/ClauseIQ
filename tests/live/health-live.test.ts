import { describe, it, expect } from 'vitest';

const runLive = process.env.RUN_LIVE_TESTS === '1';
const maybeDescribe = runLive ? describe : describe.skip;

maybeDescribe('live health check', () => {
  it('returns ok when DB is reachable', async () => {
    const { GET } = await import('@/app/api/health/route');
    const res = await GET();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.status).toBe('ok');
  });
});
