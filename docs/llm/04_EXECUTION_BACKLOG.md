# Execution Backlog (Priority Ordered)

This is the implementation sequence for turning the current codebase into a production-ready product quickly.

## P0: Must do before production

1. Durable async analysis execution [done]
- Replace fire-and-forget in API route with queue+worker or managed background job.
- Persist stage transitions and retry policy.

2. Normalize limits and entitlements [done]
- Unify frontend/backend file size and page limits by plan.
- Enforce paid/free gates with one shared server-side policy module.

3. Long-document pipeline [done for chunking+strict schema]
- Implement chunking + merge strategy for clause extraction.
- Add strict schema validation for LLM output.

4. Production rate limiting [done with Upstash path + local fallback]
- Move from in-memory map to Redis/Upstash-based distributed limits.
- Keep per-user and per-IP policies for upload/analyze/signup.

5. Data retention automation [done]
- Scheduled cleanup for expired free/paid documents.
- Hard-delete blob + dependent DB rows safely with audit logs.

## P1: Strongly recommended

1. OCR fallback path for scanned PDFs.
2. Add malware scan step for uploads.
3. Add CAPTCHA on signup flow.
4. Add core integration tests for:
- upload -> analyze lifecycle
- history + delete authorization
- Stripe webhook plan state transitions
- export entitlement checks

## P2: Launch optimization

1. Demo/sample report mode (no upload required).
2. Better observability dashboards:
- analysis latency percentile
- failure stage breakdown
- cost per analysis
3. SEO niche landing pages and conversion copy.

## First concrete sprint (recommended)

Week 1:
- queue+worker foundation
- shared limits/entitlements module
- strict LLM schema validation

Week 2:
- chunking + merge
- distributed rate limiting
- retention job

Week 3:
- integration tests + reliability hardening
- OCR fallback (if needed for target users)

Week 4:
- polish, launch checks, monitoring, demo mode
