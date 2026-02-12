#!/usr/bin/env sh
set -eu

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"

echo "==> Running unit/integration tests + build"
docker run --rm \
  -v "$ROOT_DIR":/src \
  -w /tmp \
  node:20-alpine \
  sh -lc "cp -R /src app && cd app && rm -f .env.local && npm install --silent && npm run test:run && npm run build"

echo "==> Running live smoke checks (Postgres + Redis)"
"$ROOT_DIR/scripts/run_live_checks.sh"

echo "==> Release readiness checks passed"
