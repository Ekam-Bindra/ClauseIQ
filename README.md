# ClauseGuard

Contract risk checker: upload PDF/DOCX, get risk score, flagged clauses, and negotiation bullets. Not legal advice.

## Stack

- **Frontend**: Next.js 14 (App Router), React, Tailwind
- **Backend**: Next.js API routes, Node
- **DB**: Postgres (Supabase), Drizzle ORM
- **Storage**: S3-compatible (AWS S3 or Cloudflare R2)
- **Auth**: NextAuth.js (credentials)
- **Payments**: Stripe (Checkout + Customer Portal + webhooks)

## Setup

1. Copy `.env.example` to `.env.local` and fill in:
   - `DATABASE_URL` (Supabase connection string)
   - `NEXTAUTH_URL`, `NEXTAUTH_SECRET`
   - `S3_*` or R2 credentials
   - `OPENAI_API_KEY`
   - `STRIPE_*` (optional for billing)

2. Install and run DB migrations:
   ```bash
   npm install
   npx drizzle-kit generate
   npx drizzle-kit migrate
   ```

3. Run dev server:
   ```bash
   npm run dev
   ```

## Scripts

- `npm run dev` — start dev server
- `npm run build` — production build
- `npm run db:generate` — generate Drizzle migrations
- `npm run db:migrate` — run migrations
- `npm run db:studio` — open Drizzle Studio

## Background analysis job

Analysis runs asynchronously after `POST /api/analyze` returns. On **Vercel serverless**, the process may exit after the response is sent, so the job can be killed. For production you should either:

- Run the app (and thus the job) on a **long-running Node server** (e.g. Railway, Fly.io), or  
- Use a **queue + worker** (e.g. BullMQ + Redis) and call the worker from the API route, or  
- Use **Vercel Background Functions** / `waitUntil` when available for your runtime.

## Product spec

See [docs/PRODUCT_SPEC.md](docs/PRODUCT_SPEC.md) for locked product decisions and architecture.
