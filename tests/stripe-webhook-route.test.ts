import { beforeEach, describe, expect, it, vi } from 'vitest';

const constructEventMock = vi.fn();
const handleStripeEventMock = vi.fn();
let currentSig: string | null = 'sig_ok';

vi.mock('stripe', () => ({
  default: class StripeMock {
    webhooks = {
      constructEvent: constructEventMock,
    };
  },
}));

vi.mock('next/headers', () => ({
  headers: async () => {
    const h = new Headers();
    if (currentSig) h.set('stripe-signature', currentSig);
    return h;
  },
}));

vi.mock('@/lib/stripe/webhook-handler', () => ({
  handleStripeEvent: handleStripeEventMock,
}));

describe('stripe webhook route signature handling', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.STRIPE_SECRET_KEY = 'sk_test_123';
    process.env.STRIPE_WEBHOOK_SECRET = 'whsec_123';
    currentSig = 'sig_ok';
  });

  it('returns 400 when signature header is missing', async () => {
    currentSig = null;
    const { POST } = await import('@/app/api/stripe/webhook/route');
    const res = await POST(new Request('http://localhost/api/stripe/webhook', { method: 'POST', body: '{}' }));
    expect(res.status).toBe(400);
  });

  it('returns 400 when signature validation fails', async () => {
    constructEventMock.mockImplementationOnce(() => {
      throw new Error('invalid');
    });
    const { POST } = await import('@/app/api/stripe/webhook/route');
    const res = await POST(new Request('http://localhost/api/stripe/webhook', { method: 'POST', body: '{}' }));
    expect(res.status).toBe(400);
    expect(handleStripeEventMock).not.toHaveBeenCalled();
  });

  it('handles valid event', async () => {
    constructEventMock.mockReturnValueOnce({
      type: 'checkout.session.completed',
      data: { object: { metadata: { userId: 'u1' } } },
    });
    handleStripeEventMock.mockResolvedValueOnce(undefined);

    const { POST } = await import('@/app/api/stripe/webhook/route');
    const res = await POST(new Request('http://localhost/api/stripe/webhook', { method: 'POST', body: '{"x":1}' }));
    expect(res.status).toBe(200);
    expect(constructEventMock).toHaveBeenCalled();
    expect(handleStripeEventMock).toHaveBeenCalledTimes(1);
  });
});
