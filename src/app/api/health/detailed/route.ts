import { NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { sql } from 'drizzle-orm';

function has(value?: string): boolean {
  return Boolean(value && value.trim().length > 0);
}

export async function GET() {
  let dbOk = false;
  try {
    await db.execute(sql`select 1`);
    dbOk = true;
  } catch {
    dbOk = false;
  }

  const checks = {
    db: dbOk,
    llm:
      has(process.env.OPENAI_API_KEY) ||
      has(process.env.CLAUDE_API_KEY) ||
      has(process.env.GEMINI_API_KEY) ||
      has(process.env.CUSTOM_LLM_API_KEY) ||
      has(process.env.OPENROUTER_API_KEY),
    storage: has(process.env.S3_BUCKET),
    auth: has(process.env.NEXTAUTH_SECRET),
    stripe: has(process.env.STRIPE_SECRET_KEY) && has(process.env.STRIPE_WEBHOOK_SECRET),
    rateLimitRedis: has(process.env.UPSTASH_REDIS_REST_URL) && has(process.env.UPSTASH_REDIS_REST_TOKEN),
    cronSecret: has(process.env.CRON_SECRET),
  };

  const ok = Object.values(checks).every(Boolean);
  return NextResponse.json(
    {
      status: ok ? 'ok' : 'degraded',
      checks,
      timestamp: new Date().toISOString(),
    },
    { status: ok ? 200 : 503 },
  );
}
