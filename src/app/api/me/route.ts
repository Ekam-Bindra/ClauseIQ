import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { db, subscriptions } from '@/lib/db';
import { eq } from 'drizzle-orm';
import { getPlanLimits, getUnlimitedPlanLimits, normalizePlan } from '@/lib/limits';
import { isAdminEmail } from '@/lib/admin';

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  }
  const isAdmin = isAdminEmail(session.user.email);
  const [sub] = await db
    .select({ plan: subscriptions.plan, status: subscriptions.status })
    .from(subscriptions)
    .where(eq(subscriptions.userId, session.user.id))
    .limit(1);
  const plan = normalizePlan(sub?.plan, sub?.status);
  const limits = isAdmin ? getUnlimitedPlanLimits() : getPlanLimits(plan);
  return NextResponse.json({
    id: session.user.id,
    email: session.user.email,
    name: session.user.name,
    plan: isAdmin ? 'admin' : plan,
    limits,
  });
}
