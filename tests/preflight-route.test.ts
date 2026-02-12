import { beforeEach, describe, expect, it, vi } from 'vitest';

const getServerSessionMock = vi.fn();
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

describe('admin preflight route', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getServerSessionMock.mockResolvedValue({ user: { email: 'admin@example.com' } });
    isAdminEmailMock.mockReturnValue(true);
  });

  it('rejects non-admin', async () => {
    isAdminEmailMock.mockReturnValueOnce(false);
    const { GET } = await import('@/app/api/admin/preflight/route');
    const res = await GET();
    expect(res.status).toBe(401);
  });

  it('returns blocked when required env vars are missing', async () => {
    delete process.env.DATABASE_URL;
    delete process.env.NEXTAUTH_SECRET;
    const { GET } = await import('@/app/api/admin/preflight/route');
    const res = await GET();
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.status).toBe('blocked');
    expect(Array.isArray(json.required)).toBe(true);
  });

  it('returns ready when required env vars are set', async () => {
    process.env.DATABASE_URL = 'postgresql://x';
    process.env.NEXTAUTH_SECRET = 'x';
    process.env.S3_BUCKET = 'x';
    process.env.OPENAI_API_KEY = 'x';
    process.env.CRON_SECRET = 'x';
    process.env.STRIPE_SECRET_KEY = 'x';
    process.env.STRIPE_WEBHOOK_SECRET = 'x';
    process.env.METRICS_API_KEY = 'x';
    process.env.ADMIN_EMAILS = 'admin@example.com';

    const { GET } = await import('@/app/api/admin/preflight/route');
    const res = await GET();
    const json = await res.json();
    expect(json.status).toBe('ready');
  });
});
