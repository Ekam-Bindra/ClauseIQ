# ClauseIQ Developer Overview

This document is the fastest way for a new engineer to understand what ClauseIQ does, how it is built, and where the important code paths live.

ClauseIQ is a contract analysis web application. A user uploads a PDF or DOCX contract, the app extracts text, runs AI-based clause detection, scores risk, saves findings, and presents a report with negotiation guidance. The product also includes billing, plan limits, history, export, ops tooling, and lifecycle automation.

## 1. What the app does

At a product level, ClauseIQ provides:

- Account signup and login
- Contract upload for PDF and DOCX files
- Text extraction and optional OCR fallback for hard-to-read PDFs
- AI contract review with structured clause findings
- Risk scoring and summary generation
- Negotiation bullets and redline-style suggestions
- Saved analysis history
- Comparison between two completed analyses
- PDF report export for paid users
- Stripe-based billing and subscription management
- Admin health, metrics, preflight, and job controls
- Retention cleanup and queue reliability jobs

The app is aimed at contract review rather than general document chat. Its output is optimized around risky clauses, missing protections, and practical negotiation guidance.

## 2. High-level architecture

ClauseIQ is a single Next.js application using the App Router. The frontend pages, backend API routes, and server-side business logic all live in the same repository.

Core architecture choices:

- Frontend: Next.js 14, React 18, Tailwind CSS
- Backend: Next.js route handlers running on Node
- Database: PostgreSQL via Drizzle ORM
- Auth: NextAuth credentials login, with optional Google OAuth
- Storage: S3-compatible object storage or local filesystem fallback
- AI: OpenAI SDK used against OpenAI or OpenAI-compatible providers
- Payments: Stripe Checkout, Customer Portal, and webhooks
- Observability: Sentry, health endpoints, metrics endpoint, ops dashboard
- Testing: Vitest unit/integration tests and optional live smoke checks

This is a monolith by design. That keeps product iteration simple: UI, API, DB access, and analysis logic are all colocated and versioned together.

## 3. Main user workflows

### Upload to analysis

1. User logs in and opens the dashboard.
2. User uploads a PDF or DOCX from the dashboard form.
3. `/api/upload` validates auth, origin, file type, plan limits, rate limits, and optional malware scan.
4. The raw file is stored in S3-compatible storage or local disk.
5. A `documents` row is created and monthly usage is incremented.
6. `/api/analyze` creates an `analyses` job in `pending` state and persists the chosen LLM provider/model.
7. The analysis queue claims the job and moves it through `extracting -> analyzing -> completed|failed`.
8. The frontend polls `/api/analysis/:id` until the job finishes.
9. The results page renders risk score, findings, negotiation bullets, playbook-specific alerts, and redline text.

### Billing and export

1. A free user can analyze within configured plan limits.
2. Stripe Checkout upgrades the user to `pro`.
3. Stripe webhooks update the `subscriptions` table.
4. Paid users can export the completed analysis as a PDF report.

### Operations and maintenance

1. Admins can view app health and metrics from `/dashboard/ops`.
2. Cron-style endpoints dispatch queued analyses and run retention cleanup.
3. Retention logic deletes expired documents from storage and DB.

## 4. How the analysis pipeline works

The analysis path is the core of the app.

### Step 1: Text extraction

Implemented in `src/lib/analysis/extract.ts`.

- PDFs are parsed with `pdf-parse`
- DOCX files are parsed with `mammoth`
- PDFs also have a heuristic fallback parser for malformed files
- If a PDF yields too little text, the app can call OCR.space as an optional OCR fallback
- Extracted text is normalized while preserving line boundaries for later evidence mapping

### Step 2: Job execution

Implemented in `src/lib/analysis/queue.ts` and `src/lib/analysis/runner.ts`.

- New jobs are inserted into `analyses` as `pending`
- The queue claims jobs using SQL row locking
- Jobs move through `pending`, `extracting`, `analyzing`, `completed`, or `failed`
- Failed transient jobs are requeued until `ANALYSIS_MAX_ATTEMPTS` is reached
- Stale jobs can be requeued automatically

### Step 3: Clause detection

Implemented in `src/lib/analysis/clauses.ts`.

- Contract text is split into chunks for longer documents
- Each chunk is sent to the selected model with a strict JSON prompt
- Output is validated with Zod before the app trusts it
- Findings are merged and deduplicated across chunks
- Missing critical protections can be injected as synthetic findings
- A synthesis pass can refine the merged findings set
- If no real model key is configured, mock analysis mode is used

### Step 4: Provider and model selection

Implemented in `src/lib/analysis/model-selection.ts` and persisted in the `analyses` table.

The app supports:

- `openai`
- `claude`
- `gemini`
- `other`

The execution layer still uses the OpenAI SDK, but non-OpenAI providers are supported through OpenAI-compatible endpoints such as OpenRouter or custom compatible backends. The selected provider and model are stored per analysis, so one user can run different analyses against different model families.

### Step 5: Risk scoring and persistence

Implemented in `src/lib/analysis/scoring.ts` and `src/lib/analysis/runner.ts`.

- Findings are converted into a normalized risk score
- A summary is generated from the final findings list
- Findings are written to the `findings` table
- Evidence is mapped back to approximate line ranges in the extracted text

### Step 6: Results shaping

Implemented in `src/app/api/analysis/[id]/route.ts`, `src/lib/analysis/playbooks.ts`, and `src/lib/analysis/redlines.ts`.

The API response includes:

- risk score and risk band
- summary
- clause findings
- negotiation bullets
- playbook-aware deal-breaker alerts
- prioritized actions
- redline block suggestions

## 5. Current capabilities

The current codebase supports more than the original MVP.

### End-user capabilities

- Credentials signup/login
- Optional Google login
- Upload PDF and DOCX contracts
- Choose AI bot/model at analysis time
- Review completed findings and summaries
- Tune risk thresholds and use audience-specific playbooks
- Compare two completed analyses
- View prior analyses in history
- Delete stored documents
- Export completed results as PDF on paid plans
- Access billing portal

### Admin and operational capabilities

- Preflight environment checks
- App health endpoint
- Detailed health endpoint
- 24-hour metrics endpoint
- Admin ops dashboard
- Manual analysis dispatch endpoint
- Manual retention cleanup endpoint
- Scheduled worker support via `vercel.json`

### Security and abuse controls

- Trusted-origin enforcement on sensitive endpoints
- Session auth on protected routes
- Upload file signature validation
- Optional malware scanning webhook
- Upload/analyze/login/signup rate limits
- Optional Cloudflare Turnstile on signup
- Data retention cleanup

## 6. Tech stack and why it is used

### Framework and UI

- `next`: app framework, routing, SSR, API routes
- `react` and `react-dom`: UI layer
- `tailwindcss`: utility-first styling

### Data and persistence

- `postgres`: PostgreSQL client
- `drizzle-orm`: typed DB access and schema definitions
- `drizzle-kit`: migrations and schema push

### Authentication

- `next-auth`: credentials auth, session management, optional Google OAuth

### Storage

- `@aws-sdk/client-s3`: upload/download/delete contract files
- `@aws-sdk/s3-request-presigner`: presigned upload support if needed

### AI and document processing

- `openai`: chat completion client for model calls
- `pdf-parse`: PDF text extraction
- `mammoth`: DOCX text extraction
- `zod`: validation of model output and request payloads

### Billing and reporting

- `stripe`: subscriptions, portal, webhook events
- `jspdf`: PDF export generation

### Monitoring and testing

- `@sentry/nextjs`: error reporting
- `vitest`: unit and integration tests

## 7. Data model

Defined in `src/lib/db/schema.ts`.

### `users`

- identity and login ownership

### `subscriptions`

- Stripe customer/subscription ids
- plan and status
- current billing period end

### `documents`

- uploaded contract metadata
- object storage key
- MIME type and page count

### `analyses`

- link to the source document
- job status and retry count
- chosen LLM provider and model
- final risk score and summary
- failure message and timestamps

### `findings`

- clause type
- severity
- stored snippet
- page and line references
- recommendation text

### `usage`

- monthly upload tracking per user

This schema is enough to support the current business flows without introducing separate event stores or workflow engines.

## 8. Main API surface

### Auth and user state

- `POST /api/auth/signup`
- `GET|POST /api/auth/[...nextauth]`
- `GET /api/me`

### Document and analysis flow

- `POST /api/upload`
- `POST /api/analyze`
- `GET /api/analysis/:id`
- `POST /api/analysis/:id/retry`
- `GET /api/history`
- `DELETE /api/documents/:documentId`
- `GET /api/compare`
- `GET /api/export/:analysisId`

### Billing

- `POST /api/stripe/checkout`
- `POST /api/stripe/webhook`
- `POST /api/stripe/portal`

### Ops and maintenance

- `GET /api/health`
- `GET /api/health/detailed`
- `GET /api/metrics`
- `GET /api/admin/preflight`
- `POST /api/admin/jobs/analysis/dispatch`
- `POST /api/admin/jobs/retention/cleanup`
- `POST /api/jobs/analysis/dispatch`
- `POST /api/jobs/retention/cleanup`

## 9. Repository map

These are the directories a new engineer will use most often.

- `src/app`: pages and API route handlers
- `src/components`: reusable UI components
- `src/lib/db`: schema and DB exports
- `src/lib/analysis`: extraction, queueing, AI prompts, scoring, compare, playbooks, redlines
- `src/lib/security`: origin checks and upload scanning
- `src/lib/stripe`: Stripe webhook handling
- `tests`: Vitest coverage for queueing, routes, billing, retention, metrics, and live health
- `docs`: spec, deployment notes, and developer documentation
- `drizzle`: SQL migrations
- `scripts`: release checks, docker dev, live checks

## 10. Configuration and environment

The app is heavily environment-driven.

Important config groups:

- Core app: `DATABASE_URL`, `NEXTAUTH_URL`, `NEXTAUTH_SECRET`
- Storage: `S3_*`, `STORAGE_BACKEND`, `LOCAL_STORAGE_DIR`
- AI providers: `OPENAI_*`, `CLAUDE_*`, `GEMINI_*`, `OPENROUTER_*`, `CUSTOM_LLM_*`
- Billing: `STRIPE_*`
- Limits: free/pro uploads, page caps, file-size caps, retention days
- Queue reliability: analysis timeouts, retries, stale-job minutes, synthesis settings
- Security: `ALLOWED_ORIGINS`, Turnstile keys, malware scan webhook vars
- Ops: `CRON_SECRET`, `METRICS_API_KEY`, `ADMIN_EMAILS`
- Monitoring: `SENTRY_*`

Use `.env.example` as the canonical variable list.

## 11. Local development and release workflow

Typical developer flow:

1. Install dependencies with `npm install`
2. Copy `.env.example` to `.env.local`
3. Run DB migration with `npm run db:migrate`
4. Start the app with `npm run dev`
5. Run tests with `npm run test:run`
6. Build with `npm run build`

Useful scripts:

- `npm run db:generate`
- `npm run db:migrate`
- `npm run db:studio`
- `./scripts/check_release_env.sh`
- `./scripts/release_ready.sh`
- `./scripts/run_live_checks.sh`
- `./scripts/dev_docker.sh`

## 12. Design choices worth knowing

- The app favors a single-repo monolith over microservices.
- Queueing is DB-backed rather than outsourced to a third-party workflow system.
- AI output is schema-validated before persistence.
- Storage can run against real S3-compatible providers or local disk for development.
- Plan enforcement is server-side, not only UI-side.
- Admins bypass normal plan caps and retention deletion.

These choices keep the app deployable on a small footprint while still supporting a reasonably production-ready contract workflow.

## 13. Known limitations and likely next work

Areas that remain good candidates for future development:

- deeper live end-to-end tests across upload -> analyze -> billing
- richer OCR coverage for scanned/image-heavy contracts
- more advanced clause taxonomies and prompt tuning
- stronger audit/event trails for enterprise use
- more granular billing tiers and usage metering
- background job infrastructure beyond DB polling if scale grows

## 14. Related docs

- `README.md`: setup and operational quickstart
- `docs/PRODUCT_SPEC.md`: product and architecture intent
- `docs/DEPLOYMENT_RUNBOOK.md`: deployment checklist
- `docs/llm/01_PROJECT_AUDIT.md`: implementation status snapshot

