# ClauseGuard — Product spec (locked for build)

## 0) MVP flow ✓

1. User signs up / logs in  
2. Upload contract (PDF or DOCX)  
3. System extracts text and runs analysis (async)  
4. Show results: risk score, flagged clauses, summary, negotiation bullets  
5. Save to history; allow export; enforce paywall limits  

---

## 1) Product decisions (locked)

| Decision | Choice | Notes |
|----------|--------|--------|
| **Target user** | Freelancers + startups | Broad MVP; niche SEO later. |
| **Supported files** | PDF + DOCX | PDF primary path; DOCX via mammoth/text extraction. |
| **Free tier** | 1 upload/month, max 10 pages, 5 MB/file | Stored in `usage` table; checked before upload. |
| **Paid tier** | e.g. 10 uploads/month, max 50 pages, 10 MB/file | Configurable in env. |
| **Report format** | Web results + PDF export (paid) | Export gated by subscription. |
| **Risk rubric** | High +12, Medium +7, Low +3, Missing +5; normalize 0–100; labels Low / Medium / High | Consistent, defensible. |
| **Legal posture** | Disclaimer (“not legal advice”), Privacy Policy, retention (e.g. delete docs after 30 days free / 90 paid) | Required for trust. |

---

## 2) Architecture

- **Frontend**: Next.js 14+ (App Router), React, Tailwind.  
- **Backend**: Next.js API routes (same repo).  
- **DB**: Postgres (Supabase).  
- **Storage**: S3-compatible (AWS S3 or Cloudflare R2).  
- **Auth**: NextAuth.js (credentials + OAuth; Supabase Auth optional later).  
- **Payments**: Stripe (Checkout + Customer Portal + webhooks).  
- **Analysis pipeline**: **Node only** — `pdf-parse` (PDF), `mammoth` (DOCX), OpenAI for clause detection. OCR deferred (Phase 2).  
- **Async**: “Analyzing…” UI + polling every 3s on `GET /api/analysis/:id`. Job runs in API route or serverless background (e.g. long-running route with streaming, or Inngest/Trigger.dev later). Minimum viable: single request that does extract + LLM in one go with a higher timeout for MVP.  

---

## 3) Database schema

- **users** — id, email, name, created_at  
- **subscriptions** — user_id, stripe_customer_id, stripe_subscription_id, status, plan, current_period_end  
- **documents** — id, user_id, filename, storage_key, mime_type, pages, created_at  
- **analyses** — id, document_id, status (pending|extracting|analyzing|completed|failed), risk_score, summary, created_at, completed_at, error_message  
- **findings** — id, analysis_id, clause_type, severity (high|medium|low), snippet, page, start_char, end_char, recommendation  
- **usage** — user_id, month (YYYY-MM), uploads_count  

Indexes: documents(user_id), analyses(document_id), findings(analysis_id), usage(user_id, month), subscriptions(user_id).  

---

## 4) ML/AI pipeline (Node)

- **Extraction**: `pdf-parse` for PDF; `mammoth` for DOCX → plain text. Normalize (trim, collapse whitespace, optional header/footer strip).  
- **Clause detection**: Single OpenAI (or compatible) call with structured prompt → JSON array of { clause_type, risk_level, evidence, explanation, negotiation_suggestion }.  
- **Clause types** (12): termination, auto-renewal, indemnity, limitation_of_liability, governing_law_venue, arbitration, confidentiality, ip_ownership, payment_late_fees, data_usage_sharing, exclusivity, non_solicit_non_compete.  
- **Risk score**: Sum weights (High 12, Medium 7, Low 3, Missing 5), cap at 100, then band: 0–33 Low, 34–66 Medium, 67–100 High.  
- **Evidence**: Store snippet + page; character offsets optional.  

---

## 5) API contracts

- `POST /api/upload` — body: multipart file or JSON { filename, mimeType } for presigned URL. Response: { documentId, uploadUrl? } or { documentId } if direct upload.  
- `POST /api/analyze` — body: { documentId }. Response: { analysisId }.  
- `GET /api/analysis/:id` — Response: { status, riskScore?, summary?, findings?, error? }.  
- `GET /api/history` — Response: { analyses: [{ id, documentId, filename, riskScore, createdAt }] }.  
- `POST /api/stripe/webhook` — Stripe events: checkout.session.completed, customer.subscription.updated, customer.subscription.deleted.  
- `GET /api/export/:analysisId` — Returns PDF (paid only).  

---

## 6) Frontend UX

- **Landing**: Hero, value prop, CTA, disclaimer line.  
- **Auth**: Sign up / Log in (NextAuth).  
- **Upload**: Drag/drop, file type (PDF/DOCX) + size check, then “Processing” → redirect to analysis polling page.  
- **Processing**: Poll `GET /api/analysis/:id` every 3s; show states: extracting → analyzing → generating report.  
- **Results**: Risk score, top 5 red flags, full clause table, summary, “Copy negotiation bullets”, Export PDF (paid).  
- **History**: List by date, title (filename), risk score; click → results.  
- **Billing**: Stripe Customer Portal link.  

---

## 7) Security & privacy

- HTTPS only (handled by Vercel/host).  
- Auth on all /api except webhook (Stripe signature verification).  
- File validation: allow only PDF/DOCX; max size (5 MB free, 10 MB paid).  
- Rate limit: by user + IP on upload and analyze.  
- Retention: delete document blob after 30 days (free) / 90 days (paid); “Delete document” in UI.  

---

## 8) Payments (Stripe)

- Checkout for subscription (one plan for MVP).  
- Webhooks: update `subscriptions` and optionally `usage`.  
- Usage gating: before upload, check `usage` + plan limits.  
- Customer Portal link for cancel/update payment.  

---

## 9) Deployment

- **Vercel** (Next.js).  
- **Supabase** (Postgres).  
- **S3 or R2** (object storage).  
- Worker: same Next.js API (route with longer timeout) or Inngest/Trigger.dev when needed.  

---

## 10) Observability

- Sentry for errors.  
- Structured logs (JSON) for upload/analyze.  
- Metrics (later): uploads/day, analysis duration, failures by stage.  

---

## 11) Legal & content

- Terms of Service, Privacy Policy, “Not legal advice” disclaimer, Data retention, Contact.  

---

## 12) Cost control

- Max pages: 10 (free), 50 (paid). Reject over limit.  
- Token limit per analysis (e.g. 16k input); chunk if doc large, then merge findings.  
- No OCR in MVP (avoids Tesseract/extra cost).  

---

## 13) Launch

- Rate limit + optional captcha on signup.  
- Demo/sample report (no upload).  
- SEO pages later: “Freelancer contract checker”, etc.  

---

*Spec locked. Build order: scaffold → auth → upload + storage → DB + history → extraction + LLM → results UI → risk score → export → Stripe → legal → deploy.*
