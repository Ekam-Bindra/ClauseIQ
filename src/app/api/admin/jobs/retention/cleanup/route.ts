import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { isAdminEmail } from '@/lib/admin';
import { runRetentionCleanup } from '@/lib/retention';

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email || !isAdminEmail(session.user.email)) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  }

  let dryRun = false;
  try {
    const body = await req.json().catch(() => ({}));
    dryRun = Boolean(body?.dryRun);
  } catch {
    dryRun = false;
  }

  const result = await runRetentionCleanup(dryRun);
  return NextResponse.json({ ok: true, dryRun, ...result });
}
