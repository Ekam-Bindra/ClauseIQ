import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth';
import { isAdminEmail } from '@/lib/admin';
import { processOnePendingAnalysis } from '@/lib/analysis/queue';
import { logError } from '@/lib/logger';

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email || !isAdminEmail(session.user.email)) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  }

  let maxJobs = 5;
  try {
    const body = await req.json().catch(() => ({}));
    maxJobs = Math.min(20, Math.max(1, Number(body?.maxJobs ?? 5)));
  } catch {
    maxJobs = 5;
  }

  const processedIds: string[] = [];
  let requeued = 0;
  let exhausted = 0;

  for (let i = 0; i < maxJobs; i++) {
    try {
      const result = await processOnePendingAnalysis();
      requeued += result.requeued;
      exhausted += result.exhausted;
      if (!result.processed) break;
      if (result.analysisId) processedIds.push(result.analysisId);
    } catch (e) {
      logError('Admin analysis dispatch failed', { error: String(e) });
      break;
    }
  }

  return NextResponse.json({
    ok: true,
    processed: processedIds.length,
    processedIds,
    requeued,
    exhausted,
  });
}
