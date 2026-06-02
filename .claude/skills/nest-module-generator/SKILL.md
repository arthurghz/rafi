---
name: nest-module-generator
description: >-
  Scaffold a NestJS feature module the rafi way — controller + service + DTOs + Prisma
  access + a Jest spec — bound to packages/contracts (DTOs inferred from Zod schemas, never
  hand-rolled). Use when adding a backend module/resource to apps/server, when the user says
  "scaffold a Nest module", "new controller/service for orders", "wire the service to
  Prisma", or after a contract delta needs a server implementation. Assumes the contract
  already exists (run rafi-contract-first first).
metadata:
  author: rafi-team
  version: "1.0"
allowed-tools: Read Grep Glob Edit Write Bash(pnpm:*) Bash(npx:*)
---

# nest-module-generator

## Overview
Generate a Nest module whose validation and types come from `@rafi/contracts`, keeping the
server as the single authority for rules and money. Logic lives in the **service**; the
controller is a thin contract-validated edge.

## Instructions
1. Confirm the contract slice exists in `packages/contracts` (if not, stop → `rafi-contract-first`).
2. Create under `apps/server/src/<resource>/`:
   - `<resource>.module.ts` — wires controller + service + PrismaService.
   - `<resource>.controller.ts` — routes from the contract's route metadata; validate
     request bodies with a `ZodValidationPipe(<ContractSchema>)`; return types are the
     contract response types. No business logic here.
   - `<resource>.service.ts` — all domain rules: recompute money server-side
     (`guarani-money`), pricing via the shared pricing service, state guards (RN-EST-*,
     `N→N+1`, `1→2→3`, idempotent on destination), authorize token+role per operation.
   - `dto/` — types inferred from the contract (`z.infer`), not parallel classes.
   - `<resource>.service.spec.ts` — one test per acceptance criterion from the RF spec §9,
     plus edge cases from §8 (concurrency idempotency, invalid transitions, no-coverage).
3. Use the repo's existing `PrismaService` and module conventions (Grep an existing module
   first to match style). If a new table/migration is needed → `prisma-postgis-migration`.
4. Add RF/RN traceability comments on the service methods (`spec-traceability`).
5. Run `pnpm --filter @rafi/server test` and `pnpm -w typecheck`.

## Edge cases
- Never trust client-sent totals/prices — recompute. Never compare magic `tipo` ints — use
  category flags. Mutations that must sync live should emit through the realtime gateway
  (`realtime-event`), not just return HTTP.

## Examples
- "Scaffold the `customers` module" → controller bound to `/customers` contract routes,
  service with phone-normalization (+595) and dedup, logical delete (fixing legacy
  delete-by-row-iid SQL-injection bug), spec covering RF-CLI-001..004.
