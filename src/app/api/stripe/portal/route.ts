import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import Stripe from 'stripe';
import { db, subscriptions } from '@/lib/db';
import { eq } from 'drizzle-orm';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, { apiVersion: '2024-11-20.acacia' });

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  }

  const [sub] = await db.select().from(subscriptions).where(eq(subscriptions.userId, session.user.id)).limit(1);
  let customerId = sub?.stripeCustomerId;

  if (!customerId && process.env.STRIPE_SECRET_KEY) {
    const customer = await stripe.customers.create({
      email: session.user.email,
      metadata: { userId: session.user.id },
    });
    customerId = customer.id;
    const existing = await db.select().from(subscriptions).where(eq(subscriptions.userId, session.user.id)).limit(1);
    if (!existing[0]) {
      await db.insert(subscriptions).values({
        userId: session.user.id,
        stripeCustomerId: customerId,
        status: 'free',
        plan: 'free',
      });
    } else {
      await db.update(subscriptions).set({ stripeCustomerId: customerId, updatedAt: new Date() }).where(eq(subscriptions.userId, session.user.id));
    }
  }

  if (!customerId) {
    return NextResponse.json({ url: null });
  }

  try {
    const portal = await stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: `${process.env.NEXTAUTH_URL}/dashboard/billing`,
    });
    return NextResponse.json({ url: portal.url });
  } catch (e) {
    console.error('Stripe portal error', e);
    return NextResponse.json({ url: null });
  }
}
