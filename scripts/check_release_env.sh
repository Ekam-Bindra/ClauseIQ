#!/usr/bin/env sh
set -eu

required_vars="
DATABASE_URL
NEXTAUTH_URL
NEXTAUTH_SECRET
ADMIN_EMAILS
S3_BUCKET
CRON_SECRET
STRIPE_SECRET_KEY
STRIPE_WEBHOOK_SECRET
METRICS_API_KEY
"

missing=0
echo "Checking required release environment variables..."

for var in $required_vars; do
  value=$(eval "printf '%s' \"\${$var-}\"")
  if [ -z "$value" ]; then
    echo "MISSING: $var"
    missing=$((missing + 1))
  else
    echo "OK: $var"
  fi
done

llm_ok=0
for var in OPENAI_API_KEY CLAUDE_API_KEY GEMINI_API_KEY CUSTOM_LLM_API_KEY OPENROUTER_API_KEY; do
  value=$(eval "printf '%s' \"\${$var-}\"")
  if [ -n "$value" ]; then
    llm_ok=1
    break
  fi
done
if [ "$llm_ok" -eq 1 ]; then
  echo "OK: LLM_PROVIDER_KEY"
else
  echo "MISSING: LLM_PROVIDER_KEY (set one of OPENAI_API_KEY, CLAUDE_API_KEY, GEMINI_API_KEY, CUSTOM_LLM_API_KEY, OPENROUTER_API_KEY)"
  missing=$((missing + 1))
fi

echo ""
echo "Optional (recommended) variables:"
optional_vars="
UPSTASH_REDIS_REST_URL
UPSTASH_REDIS_REST_TOKEN
NEXT_PUBLIC_TURNSTILE_SITE_KEY
TURNSTILE_SECRET_KEY
MALWARE_SCAN_WEBHOOK_URL
OCRSPACE_API_KEY
SENTRY_DSN
SENTRY_ORG
SENTRY_PROJECT
"
for var in $optional_vars; do
  value=$(eval "printf '%s' \"\${$var-}\"")
  if [ -z "$value" ]; then
    echo "OPTIONAL-MISSING: $var"
  else
    echo "OPTIONAL-OK: $var"
  fi
done

if [ "$missing" -gt 0 ]; then
  echo ""
  echo "Release env check failed: $missing required variable(s) missing."
  exit 1
fi

echo ""
echo "Release env check passed."
