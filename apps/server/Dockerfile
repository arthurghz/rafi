# syntax=docker/dockerfile:1

# ───────────────────────── base ─────────────────────────
FROM node:22-bookworm-slim AS base
RUN apt-get update \
 && apt-get install -y --no-install-recommends openssl ca-certificates \
 && rm -rf /var/lib/apt/lists/*
RUN corepack enable
WORKDIR /app

# ───────────────────────── build ─────────────────────────
FROM base AS build
ENV CI=true
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc tsconfig.base.json ./
COPY packages ./packages
COPY apps/server ./apps/server
RUN pnpm install --no-frozen-lockfile
RUN pnpm --filter @rafi/contracts build \
 && pnpm --filter @rafi/server exec prisma generate \
 && pnpm --filter @rafi/server build

# ───────────────────────── runtime ─────────────────────────
FROM base AS runtime
ENV NODE_ENV=production
COPY --from=build /app /app
WORKDIR /app/apps/server
EXPOSE 3000
CMD ["node", "dist/main.js"]
