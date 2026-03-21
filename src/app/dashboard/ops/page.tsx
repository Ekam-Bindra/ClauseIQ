import { getServerSession } from 'next-auth';
import { redirect } from 'next/navigation';
import { sql } from 'drizzle-orm';
import { authOptions } from '@/lib/auth';
import { isAdminEmail } from '@/lib/admin';
import { db } from '@/lib/db';
import { OpsActions } from '@/components/OpsActions';

function has(value?: string): boolean {
  return Boolean(value && value.trim().length > 0);
}

export default async function OpsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.email || !isAdminEmail(session.user.email)) {
    redirect('/dashboard');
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
  const statusesResult = await db.execute(sql`
    select status, count(*)::int as count
    from analyses
    where created_at >= ${since}
    group by status
    order by status asc
  `);

  const llmOk =
    has(process.env.OPENAI_API_KEY) ||
    has(process.env.CLAUDE_API_KEY) ||
    has(process.env.GEMINI_API_KEY) ||
    has(process.env.CUSTOM_LLM_API_KEY) ||
    has(process.env.OPENROUTER_API_KEY);

  const checks = {
    db: true,
    llm: llmOk,
    storage: has(process.env.S3_BUCKET),
    auth: has(process.env.NEXTAUTH_SECRET),
    stripe: has(process.env.STRIPE_SECRET_KEY) && has(process.env.STRIPE_WEBHOOK_SECRET),
    rateLimitRedis: has(process.env.UPSTASH_REDIS_REST_URL) && has(process.env.UPSTASH_REDIS_REST_TOKEN),
    cronSecret: has(process.env.CRON_SECRET),
  };

  const uploads24h = Number((uploadsResult[0] as any)?.count ?? 0);
  const totalCompleted24h = Number((analysesResult[0] as any)?.total ?? 0);
  const avgAnalysisSeconds24h = Number((analysesResult[0] as any)?.avg_seconds ?? 0);
  const statuses = statusesResult.map((r: any) => ({
    status: String(r.status),
    count: Number(r.count ?? 0),
  }));

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold mb-2">Operations</h1>
        <p className="text-zinc-600 dark:text-zinc-400 text-sm">
          Internal health and metrics (last 24h).
        </p>
      </div>

      <section>
        <h2 className="text-lg font-semibold mb-3">Health checks</h2>
        <div className="grid sm:grid-cols-2 gap-3">
          {Object.entries(checks).map(([k, ok]) => (
            <div key={k} className="rounded-lg border border-zinc-200 dark:border-zinc-700 p-3">
              <div className="font-medium">{k}</div>
              <div className={ok ? 'text-green-600' : 'text-red-600'}>{ok ? 'ok' : 'missing'}</div>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="text-lg font-semibold mb-3">Metrics (24h)</h2>
        <div className="grid sm:grid-cols-3 gap-3 mb-4">
          <div className="rounded-lg border border-zinc-200 dark:border-zinc-700 p-3">
            <div className="text-sm text-zinc-500">Uploads</div>
            <div className="text-2xl font-semibold">{uploads24h}</div>
          </div>
          <div className="rounded-lg border border-zinc-200 dark:border-zinc-700 p-3">
            <div className="text-sm text-zinc-500">Completed analyses</div>
            <div className="text-2xl font-semibold">{totalCompleted24h}</div>
          </div>
          <div className="rounded-lg border border-zinc-200 dark:border-zinc-700 p-3">
            <div className="text-sm text-zinc-500">Avg analysis seconds</div>
            <div className="text-2xl font-semibold">{avgAnalysisSeconds24h.toFixed(1)}</div>
          </div>
        </div>
        <div className="rounded-lg border border-zinc-200 dark:border-zinc-700 p-3">
          <h3 className="font-medium mb-2">Analysis status counts</h3>
          <ul className="space-y-1 text-sm">
            {statuses.map((s) => (
              <li key={s.status} className="flex justify-between">
                <span>{s.status}</span>
                <span>{s.count}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <OpsActions />
    </div>
  );
}
