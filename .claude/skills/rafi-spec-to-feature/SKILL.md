---
name: rafi-spec-to-feature
description: >-
  Turn a single rafi functional spec (an RF-XXX-NNN file under docs/especificaciones/) into
  a complete vertical slice: contract delta in packages/contracts FIRST, then a NestJS
  module (controller + service + DTOs + Prisma + tests), then a typed shadcn screen wired
  to the generated client and realtime events. Use when the user says "implement RF-PED-001",
  "build the delivery-quote feature", "ship this spec", "turn the spec into a feature", or
  references an RF code and wants working code end to end. Orchestrates the other rafi
  skills (rafi-contract-first, nest-module-generator, shadcn-screen, realtime-event,
  prisma-postgis-migration, guarani-money, spec-traceability) in the correct order.
metadata:
  author: rafi-team
  version: "1.0"
allowed-tools: Read Grep Glob Edit Write Bash(pnpm:*) Bash(git:*) Bash(npx:*)
---

# rafi-spec-to-feature

## Overview
This is the top-level orchestrator. Given **one** RF spec, it produces a working vertical
slice without skipping the contract-first discipline. It does not re-implement the lower
skills — it sequences them and keeps the work scoped to a single spec so the change stays
reviewable. The non-negotiable order is **contract → server → web**, because rafi's whole
defense against server/web drift is that types flow out of `packages/contracts` (see
`rafi-contract-first`).

## When to use
- The user names an `RF-XXX-NNN` and wants it built end to end.
- A feature needs a new endpoint **and** a screen, or a new event **and** UI for it.
- Greenfield: the module does not exist yet and you need the full slice scaffolded.

## Instructions

### 1. Read the spec, extract the contract surface
1. Open `docs/especificaciones/**/RF-XXX-NNN-*.md`. Read all 11 sections. Pull out:
   - **§4 behavior** and **§5 RN rules** → server logic + guards.
   - **§6 data/entities** → contract schemas + Prisma model. Cross-read
     `docs/referencia/modelo-de-dominio.md` for the canonical entity.
   - **§7 states/transitions** → state-machine guards (RN-EST-*).
   - **§3 endpoints** implied + the API surface in the consolidated domain model.
   - **§8 edge cases** and **§9 acceptance criteria** → these become tests, one test per
     acceptance checkbox.
2. List the **RF/RN codes** this slice implements; they become traceability comments and
   PR metadata (`spec-traceability`).
3. Decide: is this HTTP, a realtime event, or both? Most order-flow specs are both
   (mutation over WebSocket for live sync, plus a REST resource).

### 2. Contract delta FIRST (delegate)
4. Invoke the `rafi-contract-first` flow: author/modify the Zod schemas (request vs
   response split, branded `Guarani`, shared enums, RF/RN comments), regenerate OpenAPI +
   AsyncAPI + typed client, build the package, confirm `pnpm -w typecheck` is green before
   writing any impl. **Do not proceed until the contract type-checks.**

### 3. Server module (delegate)
5. Invoke `nest-module-generator` to scaffold the Nest module bound to the contract:
   controller validating via the contract schema, service holding the domain logic, DTOs
   inferred from `@rafi/contracts`, a `*.spec.ts` per acceptance criterion.
6. Implement the §5 rules in the **service** (not the controller): money recomputed
   server-side (`guarani-money`), pricing via the single pricing service (combination
   matrix + modifiers, RN-COMB-*), state transitions validated and idempotent (RN-EST-*),
   token+role authorized per operation.
7. If §6 needs a new table or a geometry column (zones/coords), invoke
   `prisma-postgis-migration` for the model + migration.

### 4. Realtime wiring if the spec needs live sync (delegate)
8. If the spec touches RF-PED-007 / a business event, invoke `realtime-event` to wire the
   gateway handler + client subscription for the event you declared in the contract.
   Enforce: validate before apply, validate before broadcast, full-state reconcile on
   reconnect.

### 5. Web screen (delegate)
9. Invoke `shadcn-screen` to build the screen against the **generated** client + event
   types, using design-system tokens. Bind acceptance criteria that are user-visible
   (e.g. priority highlight, "vino a buscar" mark, money + change display).

### 6. Verify against acceptance criteria
10. Run: `pnpm --filter @rafi/contracts test`, server unit tests, `pnpm -w typecheck`,
    `pnpm -w lint`. Map each passing test back to an acceptance checkbox from §9.
11. Use the `code-review` skill on the diff before opening the PR; ensure no hand-written
    duplicate shapes and no client-trusted money.

## Examples
- Input: "Implement RF-DEL-001 (delivery cost by zone)." → contract: `DeliveryQuoteRequest
  {lat,lon}` + `DeliveryQuoteResponse {cost: Guarani, zoneId, dentroDeCobertura}` →
  Nest `delivery` module with a point-in-polygon service (deterministic single-zone
  resolution + no-coverage policy, RN-DEL-*) → PostGIS zone polygons via
  `prisma-postgis-migration` → shadcn quote widget. Tests cover border-inside, overlap
  tie-break, no-coverage.
- Input: "Implement RF-PED-009 (priority toggle)." → contract event `change_priority`
  (toggle, capped) → gateway handler that actually toggles+caps+audits (fixing the legacy
  always-writes-1 bug) → web highlight on priority ≥ 2.

## Edge cases
- **Spec depends on another RF** (the `Depende de` row): check the dependency exists; if
  not, stop and either implement the prerequisite first or scope this slice to not need it.
- **Aspirational spec** (💡 in the header): flag it; build only the parts marked ✅/🟡 and
  note the aspirational gap in the PR.
- **Legacy bug called out in §11**: implement the corrected behavior, and reference the
  §11 note in the PR so the reviewer knows the divergence is intentional.

## References
- The lower skills do the heavy lifting: `rafi-contract-first`, `nest-module-generator`,
  `shadcn-screen`, `realtime-event`, `prisma-postgis-migration`, `guarani-money`,
  `spec-traceability`.
