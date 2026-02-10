# Project Audit (as of 2026-02-09)

This audit maps what is already done in code vs what remains from the target product checklist.

## Implemented

### Core product flow

- Signup/login implemented with NextAuth credentials and password hashing.
- File upload implemented (`PDF` and `DOCX`) and stored in S3-compatible object storage.
- Analysis pipeline implemented: extraction -> LLM clause detection -> risk scoring -> persisted findings.
- Async-like UX implemented via analysis polling page and status transitions.
- Results page implemented with risk score, top findings, full table, summary, negotiation bullets.
- History page implemented with prior analyses and delete flow.
- PDF export implemented and gated to paid plan.

### Backend/API

- `POST /api/upload`
- `POST /api/analyze`
- `GET /api/analysis/:id`
- `GET /api/history`
- `DELETE /api/documents/:documentId`
- `GET /api/me`
- `POST /api/stripe/webhook`
- `POST /api/stripe/checkout`
- `GET /api/stripe/portal`

### Data model

Implemented tables:

- `users`
- `subscriptions`
- `documents`
- `analyses`
- `findings`
- `usage`

### Legal/trust pages

- Terms page exists
- Privacy page exists
- Disclaimer page exists
- Contact page exists

### Observability and logging

- Sentry config files present
- Structured logger utility exists

## Partially Implemented / Gaps

### Async processing reliability

- DB-backed durable queue flow is now implemented with:
  - pending job enqueue
  - dispatcher endpoint
  - stale job requeue
  - max attempt guard
- `vercel.json` cron schedules are included for default deployment wiring.

### Rate limiting

- Distributed limiter path is implemented via Upstash Redis REST.
- In-memory fallback still exists for local/dev.
- Remaining gap: production Redis credentials must be set.

### Usage and plan enforcement inconsistencies

- Shared plan/limits module now enforces plan-specific size, pages, uploads, and retention days.
- Upload UI now reads limits from `/api/me`.

### AI pipeline robustness

- Chunked analysis + merge is implemented.
- Strict Zod schema validation of LLM JSON is implemented.
- OCR fallback remains pending.

### Security and abuse hardening

- Optional malware scan webhook integration is implemented for uploads.
- Optional Cloudflare Turnstile CAPTCHA is implemented for signup.
- Signup rate limiting is implemented.
- Remaining gap: configure production secrets and scanner backend.

### Data lifecycle automation

- Retention cleanup endpoint and cleanup logic are implemented.
- Scheduler wiring is included for Vercel via `vercel.json`.

### Testing and quality gates

- CI build workflow is implemented (`.github/workflows/ci.yml`).
- Containerized validation script is implemented (`scripts/validate_build_in_docker.sh`).
- Integration tests are implemented for worker queue, upload security scan, retention cleanup, and Stripe webhook transitions.
- Live smoke test path is implemented:
  - `tests/live/health-live.test.ts`
  - `scripts/run_live_checks.sh`
  - `.github/workflows/live-smoke.yml` (manual dispatch)
- Remaining gap: broader live end-to-end flow tests across upload/analyze/billing.

### Observability

- Health endpoints implemented:
  - `/api/health`
  - `/api/health/detailed`
- Metrics endpoint implemented:
  - `/api/metrics` (token-protected in production via `METRICS_API_KEY`)
- Admin operations dashboard implemented:
  - `/dashboard/ops` (restricted to `ADMIN_EMAILS`)

## High-priority remaining mismatch list

1. Add OCR fallback for scanned/image PDFs.
2. Add deeper integration tests for API/worker/billing flows.
