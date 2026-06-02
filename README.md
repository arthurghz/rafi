# rafi

Plataforma de gestión para negocios gastronómicos (pedidos, cocina, entrega, menú,
clientes, pagos, usuarios, reportes). Greenfield, **contract-first**, monorepo.

This branch scaffolds **M0 (one-command boot)** + **M1 (Auth + Orders vertical slice
with realtime)** from [`PLAN.md`](./PLAN.md).

## Demo

A walkthrough video is embedded on the landing page (`http://localhost` → section **"En acción"**)
and lives at [`apps/web/public/demo.webm`](apps/web/public/demo.webm) (served at `/demo.webm`).

<video src="https://github.com/arthurghz/rafi/raw/feat/m0-m1-contract-first-scaffold/apps/web/public/demo.webm" controls width="100%"></video>

## Quick start — one command

```bash
cp .env.example .env
docker compose up --build
```

Then open:

| URL | What |
|-----|------|
| http://localhost | Web app (log in with **admin / changeme**) |
| http://localhost:3000/health | API health |
| http://localhost:3000/api/v1/orders | API (needs `Authorization: Bearer …`) |

`docker compose up` brings up Postgres+PostGIS, Redis, runs migrations + seed (one-shot
`migrate` service gated on a healthy DB), then starts the API and the web app. No other
manual step.

> Optional DB UI: `docker compose --profile tools up` → Adminer on http://localhost:8081
> (System: PostgreSQL, Server: `postgres`, User/Pass/DB: `rafi`).

## Architecture (contract-first)

```
packages/contracts   ── ts-rest + Zod, the FROZEN single source of truth
   ├─► apps/server    NestJS — @ts-rest/nest IMPLEMENTS the contract (drift = compile error)
   └─► apps/web       React + Vite + Tailwind v4 + shadcn — CONSUMES the typed contract client
```

- **Backend** — NestJS, Prisma, PostgreSQL **+ PostGIS** (delivery zones), Socket.IO realtime, JWT (argon2) auth.
- **Frontend** — Vite + React + Tailwind v4 + shadcn-style components, TanStack Query + a typed ts-rest client, a Socket.IO live bridge.
- **Theme** — calm white base, **violet = the only interactive color**, **red = urgency/destructive only**.

## Local development (hot reload, without Docker)

```bash
pnpm install
# start Postgres+Redis however you like (e.g. `docker compose up postgres redis`), then:
pnpm --filter @rafi/contracts build
pnpm --filter @rafi/server prisma:generate
pnpm dev        # turbo: contracts (watch) + api (nest --watch) + web (vite)
```

## What's implemented in this slice

- `POST /api/v1/auth/login`, `/auth/refresh`, `GET /auth/me` (JWT, argon2id).
- `GET/POST /api/v1/orders`, `GET /orders/:id`, `PATCH /orders/:id/{state,priority,stage}`.
- `GET /api/v1/products` (menu read, to build orders).
- Realtime: `order.created` / `order.updated` broadcast over Socket.IO → the web order board updates live.
- Seed: admin user, roles, 6-stage prep pipeline, sample products (incl. a divisible), **2 overlapping PostGIS zones**, sample orders.

See `PLAN.md` §11 for the full M2–M6 roadmap.
