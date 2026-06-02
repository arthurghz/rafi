#!/usr/bin/env sh
set -e

cd /app/apps/server

echo "▶ [migrate] prisma migrate deploy (enables PostGIS + applies schema)"
pnpm exec prisma migrate deploy

echo "▶ [migrate] seed (idempotent — skips if data already present)"
pnpm exec tsx prisma/seed.ts

echo "✓ [migrate] database ready"
