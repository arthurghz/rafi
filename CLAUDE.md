# CLAUDE.md — rafi

Working notes for agents. The authoritative blueprint is [`PLAN.md`](./PLAN.md);
functional specs live under [`docs/`](./docs/) (Spanish, `RF-<MODULE>-<NNN>` codes).

## Non-negotiable principles

1. **Contract-first.** Every endpoint/event is defined ONCE in `packages/contracts`
   (ts-rest + Zod) and frozen *before* implementation. The server implements the
   contract (`@ts-rest/nest`) so drift is a compile error; the web consumes the typed
   client (`@ts-rest/core` `initClient`). **Change the contract first, then both sides.**
2. **One-command boot.** `cp .env.example .env && docker compose up` must always boot
   the whole stack with no extra steps. Don't add a manual setup step — fold it into the
   `migrate` one-shot or the images.
3. **Calm theme.** White/neutral ≥90% of every screen. **Violet** is the only
   interactive hue (one solid primary button per view). **Red** is reserved for urgency
   (`priority >= 2`, alerts) and destructive actions. Green = a confirmed result, never an
   action. Money is integer **Guaraníes** everywhere.

## Layout

```
packages/contracts   @rafi/contracts  — ts-rest router + Zod schemas (SSOT)
apps/server          @rafi/server     — NestJS + Prisma + Socket.IO
apps/web             @rafi/web        — Vite + React + Tailwind v4 + shadcn
.claude/skills       project skills (contract-first, spec→feature)
```

## Commands

```bash
docker compose up --build         # full stack
pnpm install                      # workspace deps
pnpm build                        # build all (contracts first)
pnpm --filter @rafi/server build  # nest build
pnpm --filter @rafi/web build     # vite build
pnpm --filter @rafi/server exec prisma migrate dev --name <x>   # new migration
```

## Conventions

- API base path is `/api/v1` (Nest global prefix); `/health` is excluded.
- Realtime events mirror REST DTOs (`order.created`/`order.updated` carry the `OrderDto`).
- New feature = follow `.claude/skills/rafi-spec-to-feature` (it drives `rafi-contract-first`).
