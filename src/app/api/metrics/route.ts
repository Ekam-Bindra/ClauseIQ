import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { sql } from 'drizzle-orm';

function isAuthorized(req: Request): boolean {
  const token = process.env.METRICS_API_KEY;
  if (!token) return process.env.NODE_ENV !== 'production';
  const bearer = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '').trim();
  return bearer === token || req.headers.get('x-metrics-key') === token;
}

export async function GET(req: Request) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
  }

  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const uploadsResult = await db.execute(sql`
    select count(*)::int as count
    from documents
    where created_at >= ${since}
  `);
  const analysesResult = await db.execute(sql`
    select
      count(*)::int as total,
      avg(extract(epoch from (completed_at - created_at)))::float as avg_seconds
    from analyses
    where status = 'completed'
      and created_at >= ${since}
  `);
  const failuresResult = await db.execute(sql`
    select status, count(*)::int as count
    from analyses
    where created_at >= ${since}
    group by status
    order by status asc
  `);

  const uploads24h = Number((uploadsResult[0] as any)?.count ?? 0);
  const totalCompleted24h = Number((analysesResult[0] as any)?.total ?? 0);
  const avgAnalysisSeconds24h = Number((analysesResult[0] as any)?.avg_seconds ?? 0);
  const statuses = failuresResult.map((r: any) => ({
    status: String(r.status),
    count: Number(r.count ?? 0),
  }));

  return NextResponse.json({
    window: {
      from: since.toISOString(),
      to: new Date().toISOString(),
    },
    uploads24h,
    totalCompleted24h,
    avgAnalysisSeconds24h,
    statuses,
  });
}
