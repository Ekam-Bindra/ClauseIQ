import { NextResponse } from 'next/server';
import { processOnePendingAnalysis } from '@/lib/analysis/queue';
import { logError } from '@/lib/logger';

function isAuthorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return process.env.NODE_ENV !== 'production';
  const bearer = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '').trim();
  return req.headers.get('x-cron-secret') === secret || bearer === secret;
}

export async function POST(req: Request) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  }

  const url = new URL(req.url);
  const maxJobs = Math.min(20, Math.max(1, Number(url.searchParams.get('maxJobs') ?? '5')));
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
      logError('Analysis dispatcher failed', { error: String(e) });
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

export async function GET() {
  return NextResponse.json({ message: 'Method Not Allowed' }, { status: 405 });
}
