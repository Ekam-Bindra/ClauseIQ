<div align="center">

# ⚖️ ClauseIQ

### AI-powered contract risk analysis — upload a contract, understand the risk in seconds.

Upload a **PDF or DOCX**, and ClauseIQ extracts the text, flags risky clauses by severity, computes a normalized **risk score**, and hands you **plain-English negotiation points** — backed by a clause playbook tuned to who you are.

[![Next.js](https://img.shields.io/badge/Next.js-14-000000?logo=next.js&logoColor=white)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![PostgreSQL](https://img.shields.io/badge/Postgres-Drizzle_ORM-4169E1?logo=postgresql&logoColor=white)](https://orm.drizzle.team/)
[![Stripe](https://img.shields.io/badge/Billing-Stripe-635BFF?logo=stripe&logoColor=white)](https://stripe.com/)
[![Tests](https://img.shields.io/badge/Tested_with-Vitest-6E9F18?logo=vitest&logoColor=white)](https://vitest.dev/)

> ⚠️ **Not legal advice.** ClauseIQ is a decision-support tool, not a substitute for a qualified attorney.

</div>

---

## ✨ What it does

| | Feature | Detail |
|---|---|---|
| 📄 | **Upload & extract** | PDF (`pdf-parse`) and DOCX (`mammoth`) text extraction, with file-size and page-count guards. |
| 🚦 | **Clause risk flagging** | Each clause is classified by severity — **High / Medium / Low / Missing** — with evidence snippets. |
| 📊 | **Normalized risk score** | A defensible 0–100 score (High +12, Medium +7, Low +3, Missing +5) with a Low/Medium/High label. |
| 🧭 | **Clause playbooks** | Risk lens tuned per user type — **startup, freelancer, agency, procurement** — so the same contract is judged in *your* context. |
| 🛑 | **Deal-breaker alerts** | Surfaces critical clauses that should stop a signature, derived from severity + your playbook. |
| 🔀 | **Comparison mode** | Compare two contracts side-by-side to spot what changed and what's missing. |
| ✍️ | **Redline-ready output** | Copy-ready clause rewrites and negotiation bullets you can paste straight into a counter. |
| 📥 | **PDF export** | Branded report export (plan-gated). |
| 🕘 | **History & retention** | Every analysis saved to history; documents auto-purged on a retention schedule (free vs. paid). |
| 💳 | **Billing** | Stripe Checkout, Customer Portal, and webhook-driven plan limits. |

---

## 🏗️ Architecture

A single **Next.js 14** application — UI and API routes live in the same codebase — with a **database-backed async analysis pipeline** driven by status transitions and cron-triggered workers.

```
          ┌──────────────┐      upload (PDF/DOCX)      ┌─────────────────┐
          │   Browser    │ ──────────────────────────▶ │  /api/upload    │
          │ (React + TW) │                              │  → S3 / R2      │
          └──────────────┘                              └────────┬────────┘
                 ▲                                               │ create job
                 │ poll GET /api/analysis/:id                    ▼
                 │                                      ┌─────────────────┐
                 │                                      │  analyses table │
                 │                                      │  pending →      │
                 │                                      │  extracting →   │
                 │                                      │  analyzing →    │
                 │                                      │  completed/fail │
                 │                                      └────────┬────────┘
        ┌────────┴─────────┐    cron: every minute               │
        │  Results / Score │◀───────────────────────────┐        ▼
        │  Findings / PDF  │                    ┌────────────────────────┐
        └──────────────────┘                    │ dispatch worker        │
                                                 │ extract → LLM analyze  │
                                                 │ score → persist        │
                                                 └────────────────────────┘
```

**Status machine:** `pending → extracting → analyzing → completed | failed`

**Scheduled jobs** (`vercel.json` cron):
- 🔁 Analysis dispatch — every minute
- 🧹 Retention cleanup — daily at 03:00

---

## 🧰 Tech stack

| Layer | Technology |
|---|---|
| **Framework** | Next.js 14 (App Router), React 18 |
| **Language** | TypeScript |
| **Styling** | Tailwind CSS |
| **Database** | PostgreSQL (Supabase) via Drizzle ORM + drizzle-kit |
| **Object storage** | S3-compatible (AWS S3 or Cloudflare R2) |
| **Auth** | NextAuth.js (credentials + optional Google OAuth) |
| **AI** | OpenAI / Claude / Gemini / OpenRouter / custom OpenAI-compatible endpoints |
| **Payments** | Stripe (Checkout, Billing Portal, webhooks) |
| **Extraction** | `pdf-parse`, `mammoth` |
| **Monitoring** | Sentry (optional) |
| **Testing** | Vitest (unit + live integration) |
| **Deploy** | Vercel (cron-driven workers) |

---

## 🗂️ Project structure

```
src/
├── app/
│   ├── (auth)/             # Sign-in / sign-up routes
│   ├── dashboard/          # Upload, history, compare, billing, ops
│   ├── api/                # All backend routes (analysis, stripe, jobs, export…)
│   ├── privacy/ terms/ disclaimer/   # Legal pages
│   └── contact/
├── components/             # UploadForm, DashboardNav, OpsActions…
├── lib/
│   ├── analysis/           # extract · clauses · scoring · playbooks ·
│   │                       #   compare · redlines · queue · runner
│   ├── db/                 # Drizzle schema & client
│   ├── security/           # origin checks · upload scanning
│   └── stripe/             # webhook handler
└── types/
drizzle/                    # SQL migrations
docs/                       # PRODUCT_SPEC · DEPLOYMENT_RUNBOOK · DEVELOPER_OVERVIEW
```

**Core tables:** `users` · `documents` · `analyses` · `findings` · `subscriptions` · `usage`

---

## 🚀 Getting started

### 1. Configure environment

```bash
cp .env.example .env.local
```

Fill in:

- `DATABASE_URL` — Supabase / Postgres connection string
- `NEXTAUTH_URL`, `NEXTAUTH_SECRET`
- `S3_*` (or Cloudflare R2) credentials
- **At least one** LLM key: `OPENAI_API_KEY`, `CLAUDE_API_KEY`, `GEMINI_API_KEY`, `OPENROUTER_API_KEY`, or `CUSTOM_LLM_API_KEY` (+ compatible base URL)
- `STRIPE_*` — optional, for billing
- `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` — optional, for Google login

### 2. Install & migrate

```bash
npm install
npm run db:generate
npm run db:migrate
```

### 3. Run

```bash
npm run dev
```

Open **http://localhost:3000**.

---

## 🧪 Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` / `npm start` | Production build / serve |
| `npm run lint` | ESLint |
| `npm test` | Vitest (watch) |
| `npm run test:run` | Vitest (single run) |
| `npm run test:live` | Live integration tests (`RUN_LIVE_TESTS=1`) |
| `npm run db:studio` | Drizzle Studio (browse the DB) |

---

## 🔒 Security & privacy

- **Upload scanning** and **origin/CSRF checks** before any file is processed (`src/lib/security/`).
- **Plan-enforced limits** on file size, page count, and monthly uploads (`usage` table).
- **Automatic document retention** — uploads are purged on a schedule that differs by plan.
- Secrets live only in environment files (`.env.local`), never in the repo.

---

## 📚 Documentation

In-repo deep dives live under [`docs/`](docs/):

- 📘 [`PRODUCT_SPEC.md`](docs/PRODUCT_SPEC.md) — locked product decisions, schema, rubric
- 🛠️ [`DEVELOPER_OVERVIEW.md`](docs/DEVELOPER_OVERVIEW.md) — codebase orientation
- 🚢 [`DEPLOYMENT_RUNBOOK.md`](docs/DEPLOYMENT_RUNBOOK.md) — production deploy steps
- 🎨 [`THEME_SYSTEM.md`](docs/THEME_SYSTEM.md) — design tokens & theming

---

## ⚖️ Disclaimer

ClauseIQ provides automated, informational risk analysis only. It **does not constitute legal advice**, does not create an attorney–client relationship, and should not be relied upon as a substitute for review by a qualified attorney in your jurisdiction.

---

<div align="center">
<sub>Built with Next.js, Drizzle, and a healthy distrust of fine print.</sub>
</div>
