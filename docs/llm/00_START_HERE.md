# ClauseGuard LLM Onboarding

This directory is the required preload context for any LLM agent working on this repository.

Read in this order:

1. `docs/llm/01_PROJECT_AUDIT.md`
2. `docs/llm/02_SYSTEM_MENTAL_MODEL.md`
3. `docs/llm/03_MASTER_PROMPT.md`
4. `docs/llm/04_EXECUTION_BACKLOG.md`

Operating rule:

- Do not make changes until you read all four files.
- Treat `docs/llm/01_PROJECT_AUDIT.md` as source-of-truth for current implementation status.
- Treat `docs/llm/04_EXECUTION_BACKLOG.md` as source-of-truth for build priorities.

Project identity:

- Product: ClauseGuard (AI Contract Risk Checker)
- Stack: Next.js + API routes + Postgres (Drizzle) + S3-compatible storage + Stripe
- Current status: MVP mostly implemented, with production-hardening gaps
