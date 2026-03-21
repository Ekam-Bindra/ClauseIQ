# ClauseGuard Deployment Runbook

This runbook is the final release procedure.

## 1) Prepare production environment

Set required environment variables:

- `DATABASE_URL`
- `NEXTAUTH_URL`
- `NEXTAUTH_SECRET`
- `ADMIN_EMAILS`
- `S3_BUCKET` (+ provider credentials)
- at least one LLM provider key: `OPENAI_API_KEY` or `CLAUDE_API_KEY` or `GEMINI_API_KEY` or `CUSTOM_LLM_API_KEY` or `OPENROUTER_API_KEY`
- `CRON_SECRET`
- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET`
- `METRICS_API_KEY`

Recommended extras:

- `UPSTASH_REDIS_REST_URL`
- `UPSTASH_REDIS_REST_TOKEN`
- `NEXT_PUBLIC_TURNSTILE_SITE_KEY`
- `TURNSTILE_SECRET_KEY`
- `MALWARE_SCAN_WEBHOOK_URL`
- `OCRSPACE_API_KEY`
- `SENTRY_DSN`, `SENTRY_ORG`, `SENTRY_PROJECT`

Validate env before deploy:

```bash
./scripts/check_release_env.sh
```

## 2) Database migration

Run migrations in production:

```bash
npx drizzle-kit push:pg --config=drizzle.config.ts
```

If needed, apply queue migration manually:

```sql
\i drizzle/0001_add_analysis_queue_fields.sql
\i drizzle/0002_add_analysis_llm_selection.sql
```

## 3) Pre-release gate

Run full release check locally:

```bash
./scripts/release_ready.sh
```

This executes:

- unit/integration tests
- production build
- live smoke checks (Postgres/Redis)

## 4) Deploy

Deploy app to your hosting platform.

For Vercel:

- ensure `vercel.json` cron schedules are enabled
- ensure all environment variables are set in Vercel project settings

## 5) Post-deploy validation

Health:

- `GET /api/health`
- `GET /api/health/detailed`

Metrics:

- `GET /api/metrics` with `Authorization: Bearer $METRICS_API_KEY`

Admin ops:

- Login as `ADMIN_EMAILS` user
- Open `/dashboard/ops`
- Run:
  - preflight check
  - dispatch pending jobs
  - retention dry run

## 6) Stripe webhook validation

Confirm webhook endpoint is configured:

- `POST /api/stripe/webhook`

Events:

- `checkout.session.completed`
- `customer.subscription.updated`
- `customer.subscription.deleted`

## 7) Launch decision

Launch when all are true:

- required env check passes
- release gate script passes
- health/detailed health return expected status
- webhook events reach app successfully
- first real document upload/analyze/export flow succeeds
