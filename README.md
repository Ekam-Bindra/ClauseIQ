# ClauseIQ (ClauseGuard)

Contract risk checker: upload PDF/DOCX, get risk score, flagged clauses, and negotiation bullets. Not legal advice.

## Stack

- **Frontend**: Next.js 14 (App Router), React, Tailwind
- **Backend**: Next.js API routes, Node
- **DB**: Postgres (Supabase), Drizzle ORM
- **Storage**: S3-compatible (AWS S3 or Cloudflare R2)
- **Auth**: NextAuth.js (credentials)
- **Social login**: Google OAuth (optional)
- **Payments**: Stripe (Checkout + Customer Portal + webhooks)

## Setup

1. Copy `.env.example` to `.env.local` and fill in:
   - `DATABASE_URL` (Supabase connection string)
   - `NEXTAUTH_URL`, `NEXTAUTH_SECRET`
   - `S3_*` or R2 credentials
   - At least one LLM key: `OPENAI_API_KEY` or `CLAUDE_API_KEY` or `GEMINI_API_KEY` or `CUSTOM_LLM_API_KEY` or `OPENROUTER_API_KEY`
   - Optional if using other model families: `CLAUDE_API_KEY`, `GEMINI_API_KEY`, or `CUSTOM_LLM_API_KEY` (+ compatible base URL)
   - `STRIPE_*` (optional for billing)
   - `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (optional for Google login)

2. Install and run DB migrations:
   ```bash
   npm install
   npx drizzle-kit generate
   npx drizzle-kit push:pg --config=drizzle.config.ts
   ```
   If you are applying changes manually, run:
   - `drizzle/0001_add_analysis_queue_fields.sql`
   - `drizzle/0002_add_analysis_llm_selection.sql`
   on your Postgres DB.

3. Run dev server:
   ```bash
   npm run dev
   ```

## Scripts

- `npm run dev` — start dev server
- `npm run build` — production build
- `npm run test:run` — run tests once (Vitest)
- `npm run test:live` — run live DB smoke tests (requires `DATABASE_URL`)
- `npm run db:generate` — generate Drizzle migrations
- `npm run db:migrate` — apply schema to Postgres (`drizzle-kit push:pg`)
- `npm run db:studio` — open Drizzle Studio

If Node/npm are unavailable locally, run containerized validation:

- `./scripts/validate_build_in_docker.sh`
- `./scripts/run_live_checks.sh` (spins local Postgres/Redis via Docker compose for live smoke checks)
- `./scripts/release_ready.sh` (full release gate: tests + build + live smoke)
- `./scripts/check_release_env.sh` (fails if required production env vars are missing)
- `./scripts/dev_docker.sh` (stable local dev boot in Docker; clears stale `.next` cache to avoid chunk/module errors)

## Optional: Sentry

Set `SENTRY_DSN` and optionally `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_ORG`, `SENTRY_PROJECT` to enable error tracking. Leave unset to disable.
`src/app/global-error.tsx` is included to capture app-router render errors.

## Optional anti-abuse + security

- Signup supports optional Cloudflare Turnstile:
  - `NEXT_PUBLIC_TURNSTILE_SITE_KEY`
  - `TURNSTILE_SECRET_KEY`
- Upload supports optional malware-scan webhook:
  - `MALWARE_SCAN_WEBHOOK_URL`
  - `MALWARE_SCAN_WEBHOOK_TOKEN`
  - `MALWARE_SCAN_FAIL_OPEN`
- PDF extraction supports optional OCR fallback (for scanned/image PDFs):
  - `OCRSPACE_API_KEY`
  - `OCRSPACE_API_URL`
  - `OCRSPACE_LANGUAGE`
  - `OCR_MIN_TEXT_CHARS`

## Health and metrics endpoints

- `GET /api/health`: liveness/readiness baseline (DB ping).
- `GET /api/health/detailed`: dependency checks (DB, auth, storage, Stripe, Redis, cron secret).
- `GET /api/metrics`: 24h operational metrics (`uploads24h`, `avgAnalysisSeconds24h`, status counts).
- Internal dashboard ops page: `/dashboard/ops` (only for emails listed in `ADMIN_EMAILS`).
- Admin API controls:
  - `POST /api/admin/jobs/analysis/dispatch`
  - `POST /api/admin/jobs/retention/cleanup`
  - `GET /api/admin/preflight`
  (session-authenticated and restricted to `ADMIN_EMAILS`)

Metrics endpoint auth:
- `Authorization: Bearer $METRICS_API_KEY` (or `x-metrics-key: $METRICS_API_KEY`)
- If `METRICS_API_KEY` is unset, access is allowed only outside production.

## Durable analysis worker

`POST /api/analyze` now enqueues jobs in the DB (`analyses.status = pending`), and a dispatcher processes pending jobs.

Run this endpoint from a scheduler (e.g. Vercel Cron) every minute:

- `POST /api/jobs/analysis/dispatch?maxJobs=5`
- Header: `Authorization: Bearer $CRON_SECRET` (or `x-cron-secret: $CRON_SECRET`)

The dispatcher includes:

- stale-job requeue for stalled `extracting/analyzing` jobs
- max-attempt protection (`ANALYSIS_MAX_ATTEMPTS`)

`vercel.json` in this repo includes default cron schedules for both worker and retention cleanup.

## Retention cleanup job

Run this endpoint from a scheduler (daily recommended):

- `POST /api/jobs/retention/cleanup`
- Header: `Authorization: Bearer $CRON_SECRET` (or `x-cron-secret: $CRON_SECRET`)

Use `?dryRun=1` to preview counts without deletion.

## Product spec

See [docs/PRODUCT_SPEC.md](docs/PRODUCT_SPEC.md) for locked product decisions and architecture.
Developer architecture and feature overview: [docs/DEVELOPER_OVERVIEW.md](docs/DEVELOPER_OVERVIEW.md).
Deployment checklist and production launch steps: [docs/DEPLOYMENT_RUNBOOK.md](docs/DEPLOYMENT_RUNBOOK.md).
## Optional Google login

- Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
- Set `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true` to show Google buttons on login/signup.
- Add authorized redirect URI in Google Cloud console:
  - `https://<your-domain>/api/auth/callback/google`
  - `http://localhost:3000/api/auth/callback/google` for local dev
