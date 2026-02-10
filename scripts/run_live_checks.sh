#!/usr/bin/env sh
set -eu

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
PROJECT_NAME="clauseiq_live"
NETWORK_NAME="${PROJECT_NAME}_default"
DATABASE_URL="postgresql://clauseiq:clauseiq@postgres:5432/clauseiq"

cleanup() {
  docker compose -p "$PROJECT_NAME" -f "$ROOT_DIR/docker-compose.live.yml" down -v >/dev/null 2>&1 || true
}
trap cleanup EXIT

docker compose -p "$PROJECT_NAME" -f "$ROOT_DIR/docker-compose.live.yml" up -d postgres redis

docker run --rm --network "$NETWORK_NAME" postgres:16-alpine sh -lc \
  "until pg_isready -h postgres -U clauseiq -d clauseiq; do sleep 1; done"

docker run --rm \
  -v "$ROOT_DIR":/app \
  -w /app \
  --network "$NETWORK_NAME" \
  -e DATABASE_URL="$DATABASE_URL" \
  -e RUN_LIVE_TESTS=1 \
  node:20-alpine \
  sh -lc "npm install --silent && npm run test:live"
