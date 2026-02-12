#!/usr/bin/env sh
set -eu

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"

cd "$ROOT_DIR"
docker compose -f docker-compose.live.yml up -d postgres redis

docker run --rm --network clauseiq_default \
  -e DATABASE_URL='postgresql://clauseiq:clauseiq@postgres:5432/clauseiq' \
  -v "$ROOT_DIR":/app -w /app node:20-alpine \
  sh -lc "npm install --silent && npx drizzle-kit push:pg --config=drizzle.config.ts"

docker rm -f clauseiq-app-dev >/dev/null 2>&1 || true
docker run -d --name clauseiq-app-dev \
  --network clauseiq_default \
  -p 3001:3000 \
  -v "$ROOT_DIR":/app -w /app \
  --env-file .env.local \
  node:20-alpine \
  sh -lc "rm -rf .next && npm install --silent && npm run dev -- --hostname 0.0.0.0 --port 3000"

echo "App is starting on http://localhost:3001"
