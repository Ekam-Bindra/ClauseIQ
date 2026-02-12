# ClauseIQ / ClauseGuard App Overview

## What this app is
ClauseIQ (package name: `clauseguard`) is a contract risk analysis web app. Users sign up, upload a PDF or DOCX contract, and receive:
- A normalized risk score
- Flagged clauses with severity
- A summary and negotiation suggestions
- History tracking and (paid) PDF export

It is explicitly positioned as **not legal advice**.

## What it runs on
- Runtime: Node.js with Next.js 14 App Router
- Frontend: React 18 + Tailwind CSS
- Backend: Next.js API routes in the same codebase
- Database: PostgreSQL (typically Supabase)
- ORM: Drizzle ORM + drizzle-kit migrations
- Object storage: S3-compatible storage (AWS S3 or Cloudflare R2)
- Auth: NextAuth.js (credentials)
- Payments: Stripe (Checkout, Billing Portal, webhooks)
- AI analysis: OpenAI API
- Monitoring (optional): Sentry
- Caching/queue support (optional/recommended): Redis/Upstash

## Core user flow
1. User signs up/logs in.
2. User uploads PDF/DOCX.
3. System creates an analysis job (`pending`) and dispatch worker processes it.
4. Text extraction + clause analysis run asynchronously.
5. User polls analysis status until completed.
6. Results appear in dashboard/history and can be exported (plan-gated).

## Architecture and execution model
- Single Next.js monorepo-style app (UI + API routes together).
- Async analysis pipeline is DB-backed using the `analyses` table status transitions (`pending`, `extracting`, `analyzing`, `completed`, `failed`).
- Scheduled jobs are triggered by cron endpoints:
  - Analysis dispatch: every minute
  - Retention cleanup: daily at 03:00
- Designed for deployment on Vercel with cron config in `vercel.json`.

## Database model (high level)
Main tables in `src/lib/db/schema.ts`:
- `users`
- `subscriptions`
- `documents`
- `analyses`
- `findings`
- `usage`

These support authentication, billing/plan state, uploaded documents, analysis outcomes, clause findings, and monthly usage limits.

## Key API capabilities
Representative endpoints:
- Upload + validation: `/api/upload`
- Start analysis: `/api/analyze`
- Analysis status/result: `/api/analysis/[id]`
- History: `/api/history`
- Export report: `/api/export/[analysisId]`
- Stripe: `/api/stripe/checkout`, `/api/stripe/portal`, `/api/stripe/webhook`
- Health checks: `/api/health`, `/api/health/detailed`
- Ops/metrics/jobs:
  - `/api/metrics`
  - `/api/jobs/analysis/dispatch`
  - `/api/jobs/retention/cleanup`
  - Admin equivalents under `/api/admin/...`

## Security, controls, and abuse prevention
- Session-protected app/API routes (except Stripe webhook with signature verification).
- File type/size constraints and optional malware webhook scanning.
- Optional Cloudflare Turnstile for signup.
- Rate limiting utilities are present for abuse protection.
- Role-like ops access using `ADMIN_EMAILS`.
- Data retention cleanup job for operational/privacy controls.

## Environment and operations
Important environment variables include:
- Core: `DATABASE_URL`, `NEXTAUTH_URL`, `NEXTAUTH_SECRET`, `OPENAI_API_KEY`
- Storage: `S3_BUCKET` and provider credentials
- Jobs/security: `CRON_SECRET`, `METRICS_API_KEY`
- Billing: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`
- Optional: `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, Sentry vars, Turnstile vars, OCR vars

Ops scripts in `scripts/` support:
- Environment validation
- Release gate checks
- Docker-based live checks
- Docker-assisted local dev stability

## Local development and test stack
- Package manager/runtime tooling: npm + Node
- Test framework: Vitest
- Build: `next build`
- DB migration: drizzle-kit (`db:generate`, `db:migrate`)
- Live checks can run with local Docker Postgres/Redis (`docker-compose.live.yml`).

## Deployment posture
- Primary target: Vercel (with configured cron schedules).
- Backing services: managed Postgres + S3-compatible object storage.
- Production runbook and release checklist are documented in `docs/DEPLOYMENT_RUNBOOK.md`.

## Notes on naming in this repo
- Repository/workspace name references **ClauseIQ**.
- Product/docs/package references mostly use **ClauseGuard** (`name: clauseguard`).
- Functionally, both labels currently refer to this same application codebase.
