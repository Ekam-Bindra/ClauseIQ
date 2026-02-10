import { describe, it, expect, vi, beforeEach } from 'vitest';

const selectLimitMock = vi.fn();
const selectWhereMock = vi.fn(() => ({ limit: selectLimitMock }));
const selectFromMock = vi.fn(() => ({ where: selectWhereMock }));
const selectMock = vi.fn(() => ({ from: selectFromMock }));

const updateWhereMock = vi.fn();
const updateSetMock = vi.fn(() => ({ where: updateWhereMock }));
const updateMock = vi.fn(() => ({ set: updateSetMock }));

const insertValuesMock = vi.fn();
const insertMock = vi.fn(() => ({ values: insertValuesMock }));

vi.mock('@/lib/db', () => ({
  db: {
    select: selectMock,
    update: updateMock,
    insert: insertMock,
  },
  subscriptions: {
    id: 'id',
    userId: 'userId',
    stripeSubscriptionId: 'stripeSubscriptionId',
  },
}));

describe('stripe webhook transitions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.STRIPE_SECRET_KEY = process.env.STRIPE_SECRET_KEY || 'sk_test_x';
  });

  it('checkout.session.completed updates existing subscription', async () => {
    selectLimitMock.mockResolvedValueOnce([{ id: 'sub-1' }]);
    const { handleStripeEvent } = await import('@/lib/stripe/webhook-handler');
    await handleStripeEvent({
      type: 'checkout.session.completed',
      data: {
        object: {
          customer: 'cus_1',
          subscription: 'sub_1',
          metadata: { userId: 'user-1' },
        },
      },
    } as any);

    expect(updateMock).toHaveBeenCalled();
    expect(insertMock).not.toHaveBeenCalled();
  });

  it('checkout.session.completed inserts when missing subscription row', async () => {
    selectLimitMock.mockResolvedValueOnce([]);
    const { handleStripeEvent } = await import('@/lib/stripe/webhook-handler');
    await handleStripeEvent({
      type: 'checkout.session.completed',
      data: {
        object: {
          customer: 'cus_2',
          subscription: 'sub_2',
          metadata: { userId: 'user-2' },
        },
      },
    } as any);

    expect(insertMock).toHaveBeenCalled();
  });

  it('customer.subscription.updated writes status/period for matched row', async () => {
    selectLimitMock.mockResolvedValueOnce([{ id: 'sub-9' }]);
    const { handleStripeEvent } = await import('@/lib/stripe/webhook-handler');
    await handleStripeEvent({
      type: 'customer.subscription.updated',
      data: {
        object: {
          id: 'sub_9',
          status: 'past_due',
          current_period_end: 1700000000,
        },
      },
    } as any);

    expect(updateMock).toHaveBeenCalled();
    expect(updateSetMock).toHaveBeenCalled();
  });

  it('customer.subscription.deleted downgrades plan', async () => {
    const { handleStripeEvent } = await import('@/lib/stripe/webhook-handler');
    await handleStripeEvent({
      type: 'customer.subscription.deleted',
      data: {
        object: { id: 'sub_dead' },
      },
    } as any);

    expect(updateSetMock).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'cancelled',
        plan: 'free',
      }),
    );
  });
});
