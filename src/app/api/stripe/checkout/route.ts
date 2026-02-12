import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import Stripe from 'stripe';
import { enforceTrustedOrigin } from '@/lib/security/origin';

const priceId = process.env.STRIPE_PRICE_ID;
const baseUrl = process.env.NEXTAUTH_URL || 'http://localhost:3000';

export async function POST(req: Request) {
  const originErr = enforceTrustedOrigin(req);
  if (originErr) return originErr;

  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  }
  if (!process.env.STRIPE_SECRET_KEY || !priceId) {
    return NextResponse.json({ message: 'Checkout not configured' }, { status: 503 });
  }

  try {
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY, { apiVersion: '2023-10-16' });
    const checkoutSession = await stripe.checkout.sessions.create({
      mode: 'subscription',
      customer_email: session.user.email ?? undefined,
      client_reference_id: session.user.id,
      metadata: { userId: session.user.id },
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: `${baseUrl}/dashboard/billing?success=1`,
      cancel_url: `${baseUrl}/dashboard/billing?canceled=1`,
    });
    return NextResponse.json({ url: checkoutSession.url });
  } catch (e) {
    console.error('Stripe checkout error', e);
    return NextResponse.json({ message: 'Could not create checkout session' }, { status: 500 });
  }
}
