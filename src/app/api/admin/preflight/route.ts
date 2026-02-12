import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { isAdminEmail } from '@/lib/admin';
import { getPreflightChecks } from '@/lib/preflight';

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email || !isAdminEmail(session.user.email)) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  }

  const checks = getPreflightChecks();
  return NextResponse.json({
    status: checks.requiredOk ? 'ready' : 'blocked',
    ...checks,
    timestamp: new Date().toISOString(),
  });
}
