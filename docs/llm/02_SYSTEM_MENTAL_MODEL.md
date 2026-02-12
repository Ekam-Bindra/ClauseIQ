# System Mental Model

Use this as the architecture map before editing code.

## Product goal

Convert uploaded contracts into a structured risk report with actionable negotiation guidance, with subscription-based usage controls.

## Runtime topology

- Web app: Next.js App Router (UI + API routes)
- Database: Postgres via Drizzle ORM
- File storage: S3-compatible bucket
- LLM analysis: OpenAI-compatible chat completion
- Payments: Stripe checkout, portal, webhook reconciliation

## Primary data flow

1. User authenticates via credentials auth.
2. User uploads PDF/DOCX (`/api/upload`).
3. File is persisted to object storage and metadata row is inserted (`documents`).
4. User triggers analysis (`/api/analyze`), which creates `analyses` row in `pending`.
5. Pipeline runs:
   - set status `extracting`
   - download object
   - extract normalized text
   - page-limit enforcement
   - set status `analyzing`
   - call LLM for clause detection JSON
   - compute risk score
   - insert `findings`
   - finalize `analyses` as `completed` or `failed`
6. UI polls `/api/analysis/:id` until terminal state.
7. User views results/history and may export PDF (paid plan only).

## Domain entities

- User: identity + auth
- Subscription: plan and Stripe mapping
- Document: contract file metadata/storage key
- Analysis: lifecycle state and report-level output
- Finding: per-clause structured risk item
- Usage: monthly metering

## Contract intelligence model

- Supported clause families: 12 standardized types
- Finding shape:
  - `clauseType`
  - `riskLevel`
  - `evidence`
  - `explanation`
  - `negotiationSuggestion`
  - optional `page`
- Score model:
  - high +12
  - medium +7
  - low +3
  - missing +5
  - capped to 0-100
  - labels: Low / Medium / High

## Trust and compliance posture

- Product states "not legal advice"
- User-facing legal pages exist
- Deletion endpoint exists, but automated retention lifecycle is pending

## Architecture risks to keep in mind

- Async processing is not durable in pure serverless execution.
- In-memory limiter is not global.
- Large/scanned files can underperform without chunking/OCR.
