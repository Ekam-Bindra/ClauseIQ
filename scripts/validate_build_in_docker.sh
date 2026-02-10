#!/usr/bin/env sh
set -eu

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"

docker run --rm \
  -v "$ROOT_DIR":/src \
  -w /tmp \
  node:20-alpine \
  sh -lc "cp -R /src app && cd app && rm -f .env.local && npm install --silent && npm run build"
