type Check = {
  key: string;
  ok: boolean;
  detail: string;
};

function has(value?: string | null): boolean {
  return Boolean(value && value.trim().length > 0);
}

export function getPreflightChecks() {
  const hasAnyLlmKey =
    has(process.env.OPENAI_API_KEY) ||
    has(process.env.CLAUDE_API_KEY) ||
    has(process.env.GEMINI_API_KEY) ||
    has(process.env.CUSTOM_LLM_API_KEY) ||
    has(process.env.OPENROUTER_API_KEY);

  const checks: Check[] = [
    { key: 'DATABASE_URL', ok: has(process.env.DATABASE_URL), detail: 'Postgres connection string' },
    { key: 'NEXTAUTH_SECRET', ok: has(process.env.NEXTAUTH_SECRET), detail: 'Session signing secret' },
    { key: 'S3_BUCKET', ok: has(process.env.S3_BUCKET), detail: 'Object storage bucket' },
    { key: 'LLM_PROVIDER_KEY', ok: hasAnyLlmKey, detail: 'At least one LLM provider key configured' },
    { key: 'CRON_SECRET', ok: has(process.env.CRON_SECRET), detail: 'Cron/admin route secret' },
    { key: 'STRIPE_SECRET_KEY', ok: has(process.env.STRIPE_SECRET_KEY), detail: 'Stripe secret key' },
    { key: 'STRIPE_WEBHOOK_SECRET', ok: has(process.env.STRIPE_WEBHOOK_SECRET), detail: 'Stripe webhook secret' },
    { key: 'METRICS_API_KEY', ok: has(process.env.METRICS_API_KEY), detail: 'Metrics endpoint auth key' },
    { key: 'ADMIN_EMAILS', ok: has(process.env.ADMIN_EMAILS), detail: 'Admin access email allowlist' },
  ];

  const optional: Check[] = [
    { key: 'UPSTASH_REDIS_REST_URL', ok: has(process.env.UPSTASH_REDIS_REST_URL), detail: 'Distributed rate limit backend' },
    { key: 'UPSTASH_REDIS_REST_TOKEN', ok: has(process.env.UPSTASH_REDIS_REST_TOKEN), detail: 'Distributed rate limit token' },
    { key: 'NEXT_PUBLIC_TURNSTILE_SITE_KEY', ok: has(process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY), detail: 'Signup captcha public key' },
    { key: 'TURNSTILE_SECRET_KEY', ok: has(process.env.TURNSTILE_SECRET_KEY), detail: 'Signup captcha secret' },
    { key: 'MALWARE_SCAN_WEBHOOK_URL', ok: has(process.env.MALWARE_SCAN_WEBHOOK_URL), detail: 'Upload scanning webhook' },
    { key: 'OCRSPACE_API_KEY', ok: has(process.env.OCRSPACE_API_KEY), detail: 'OCR fallback provider key' },
    { key: 'SENTRY_DSN', ok: has(process.env.SENTRY_DSN), detail: 'Error monitoring DSN' },
    { key: 'SENTRY_ORG', ok: has(process.env.SENTRY_ORG), detail: 'Sentry org slug' },
    { key: 'SENTRY_PROJECT', ok: has(process.env.SENTRY_PROJECT), detail: 'Sentry project slug' },
  ];

  const requiredOk = checks.every((c) => c.ok);
  return { required: checks, optional, requiredOk };
}
