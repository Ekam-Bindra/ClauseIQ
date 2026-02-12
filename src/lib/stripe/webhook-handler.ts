import Stripe from 'stripe';
import { db, subscriptions } from '@/lib/db';
import { eq } from 'drizzle-orm';

export async function handleStripeEvent(event: Stripe.Event): Promise<void> {
  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object as Stripe.Checkout.Session;
      const customerId = session.customer as string;
      const subId = session.subscription as string;
      const userId = session.metadata?.userId;
      if (!userId) break;
      const existing = await db.select().from(subscriptions).where(eq(subscriptions.userId, userId)).limit(1);
      if (existing[0]) {
        await db.update(subscriptions).set({
          stripeCustomerId: customerId,
          stripeSubscriptionId: subId,
          status: 'active',
          plan: 'pro',
          updatedAt: new Date(),
        }).where(eq(subscriptions.userId, userId));
      } else {
        await db.insert(subscriptions).values({
          userId,
          stripeCustomerId: customerId,
          stripeSubscriptionId: subId,
          status: 'active',
          plan: 'pro',
        });
      }
      break;
    }
    case 'customer.subscription.updated': {
      const sub = event.data.object as Stripe.Subscription;
      const rows = await db.select().from(subscriptions).where(eq(subscriptions.stripeSubscriptionId, sub.id)).limit(1);
      if (rows[0]) {
        await db.update(subscriptions).set({
          status: sub.status === 'active' ? 'active' : sub.status,
          currentPeriodEnd: sub.current_period_end ? new Date(sub.current_period_end * 1000) : null,
          updatedAt: new Date(),
        }).where(eq(subscriptions.id, rows[0].id));
      }
      break;
    }
    case 'customer.subscription.deleted': {
      const sub = event.data.object as Stripe.Subscription;
      await db.update(subscriptions).set({
        status: 'cancelled',
        plan: 'free',
        stripeSubscriptionId: null,
        currentPeriodEnd: null,
        updatedAt: new Date(),
      }).where(eq(subscriptions.stripeSubscriptionId, sub.id));
      break;
    }
    default:
      break;
  }
}
