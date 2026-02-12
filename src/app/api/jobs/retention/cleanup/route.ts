import { NextResponse } from 'next/server';
import { runRetentionCleanup } from '@/lib/retention';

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
  const dryRun = url.searchParams.get('dryRun') === '1';
  const result = await runRetentionCleanup(dryRun);
  return NextResponse.json({ ok: true, dryRun, ...result });
}

export async function GET() {
  return NextResponse.json({ message: 'Method Not Allowed' }, { status: 405 });
}
