---
name: rafi-contract-first
description: >-
  Add or modify an HTTP endpoint or a realtime business event in rafi by editing the
  contract package FIRST (Zod schemas + OpenAPI + AsyncAPI in packages/contracts),
  regenerating the typed client and shared types, and ONLY THEN touching the NestJS
  server and the web app. Use whenever you change an API surface, a DTO, a WebSocket
  event payload, an enum, or a response shape; when the user says "add endpoint",
  "change the contract", "new field on the order", "regenerate types/client",
  "openapi", "the front and back disagree on the shape", or mentions packages/contracts.
  This is the mandatory entry point for any change that crosses the server/web boundary.
metadata:
  author: rafi-team
  version: "1.0"
allowed-tools: Read Grep Glob Edit Write Bash(pnpm:*) Bash(git:*) Bash(node:*)
---

# rafi-contract-first

## Overview
rafi is **contract-first**: `packages/contracts` is the single source of truth for every
shape that crosses a process boundary (HTTP request/response, WebSocket event, shared
enums like order state, modality, payment status). The server validates against it, the
web client is generated from it. **Code that touches an API without changing the contract
first is a bug**, because it lets the server and the web app drift apart — exactly the
class of defect the legacy SGLG suffered (client-trusted totals, duplicated zone/price
logic, APP vs SYS disagreeing on combination fallback). Editing impl before the contract
also defeats type-checking: the generated client would still describe the old shape.

Follow the phases **in order**. Do not write server controllers or web fetch calls until
the contract is regenerated and type-checks.

## When to use
- Adding/removing/renaming an HTTP endpoint or changing its request/response.
- Adding a field to a DTO, changing a type, adding/removing an enum value.
- Adding or changing a realtime business event payload (delegate the gateway/client
  wiring to the `realtime-event` skill, but the **contract delta still starts here**).
- Anything that makes the server and web "disagree on the shape".

## Repository assumptions (verify, don't guess)
This skill assumes the rafi monorepo layout below. **Before doing anything, confirm it**
with `Glob`/`Read`; if the repo is still being scaffolded, create only the missing pieces
and keep the contract package authoritative.

```
packages/contracts/
├── src/
│   ├── http/            # one file per resource: orders, customers, catalog, zones, ...
│   │   └── orders.ts    # Zod schemas + route metadata (method, path, params, body, response)
│   ├── events/          # realtime business events (one file per event family)
│   │   └── order-events.ts
│   ├── shared/          # cross-cutting enums & value objects
│   │   ├── money.ts     # Guaraní = integer, branded type (see guarani-money skill)
│   │   ├── order-state.ts# estado 1|2|3, prep-stage ids
│   │   └── ids.ts
│   └── index.ts         # re-exports everything
├── openapi/openapi.json # GENERATED — never hand-edit
├── asyncapi/asyncapi.yaml# GENERATED — never hand-edit
└── package.json         # scripts: build, gen:openapi, gen:asyncapi, gen:client
apps/server/             # NestJS — imports @rafi/contracts, validates with it
apps/web/                # React + shadcn — imports the generated client + @rafi/contracts
```

If package/script names differ, read `packages/contracts/package.json` and the root
`pnpm-workspace.yaml` / `turbo.json` and adapt — **prefer the existing scripts over
inventing commands**. See [references/CONTRACT-CONVENTIONS.md](references/CONTRACT-CONVENTIONS.md)
for the exact schema-authoring conventions (branded money, enum naming, event envelope).

## Instructions (phased — do not skip ahead)

### Phase 0 — Locate the spec and the contract slice
1. Identify the governing `RF-XXX-NNN` spec under `docs/especificaciones/` and read it
   (and any `RN-` rules it references in `docs/referencia/`). The contract change must
   match the spec's data/entities (§6) and rules (§5). Cite the RF/RN codes you are
   implementing — they become traceability comments (see `spec-traceability` skill).
2. `Grep` `packages/contracts/src` for the resource/event you are touching to find the
   existing file and naming style. Reuse the existing patterns; do not introduce a second
   convention.

### Phase 1 — Edit the CONTRACT first (source of truth)
3. Edit the Zod schema(s) in `packages/contracts/src/http/<resource>.ts` (or
   `events/<family>.ts`). Rules:
   - Money fields use the branded `Guarani` integer type from `shared/money.ts` — never
     a bare `number`, never decimals (Guaraníes have no cents). See `guarani-money`.
   - State/enum fields reference the shared enums (`order-state.ts`), never inline magic
     numbers. Behaviors come from flags, not from `tipo` integers (RN-CAT-1/2).
   - Server-resolved values (order `total`, item `price`, delivery cost, `demora`) are
     **response-only** — the request must not let the client send a price the server trusts
     (legacy trusted client totals; do not repeat this). Make request and response schemas
     distinct.
   - Add a short doc comment tying the field to its RF/RN code.
4. Re-export new schemas from `src/index.ts`.

### Phase 2 — Regenerate artifacts and types
5. Build + regenerate, using the package's own scripts:
   ```bash
   pnpm --filter @rafi/contracts gen:openapi   # Zod -> openapi/openapi.json
   pnpm --filter @rafi/contracts gen:asyncapi   # event schemas -> asyncapi/asyncapi.yaml (if events changed)
   pnpm --filter @rafi/contracts gen:client     # -> typed client consumed by apps/web
   pnpm --filter @rafi/contracts build          # emit d.ts so server+web see new types
   ```
   (If these scripts do not exist yet, read `package.json`; if truly absent, create them
   rather than running ad-hoc generators, so the pipeline is reproducible.)
6. **Do not hand-edit** `openapi.json` or `asyncapi.yaml` — they are generated. If the
   output looks wrong, fix the Zod source and regenerate.

### Phase 3 — Make the server conform
7. Now (and only now) update `apps/server`. The controller/DTO must derive validation from
   the contract (e.g. a `ZodValidationPipe` over the contract schema), not a hand-written
   parallel DTO. For a new module, delegate scaffolding to `nest-module-generator`.
8. Re-assert server-side authority: re-validate token+role per operation, recompute money
   server-side, validate state transitions `N→N+1` / `1→2→3` (RN-EST-*). The contract is
   the shape; the server still owns the rules.

### Phase 4 — Consume on the web
9. Update `apps/web` to use the **regenerated** client/types. For a new screen, delegate to
   `shadcn-screen`. Never re-declare the response shape by hand in the web app — import it
   from `@rafi/contracts` / the generated client so a future contract change breaks the
   build loudly.

### Phase 5 — Verify the boundary holds
10. Type-check the whole workspace and run contract tests:
    ```bash
    pnpm -w typecheck        # server + web must compile against the new types
    pnpm --filter @rafi/contracts test
    ```
11. Confirm there are **no hand-written duplicate shapes**: `Grep` for the field/type name
    across `apps/` and ensure every use flows from `@rafi/contracts`.

## Examples
- Input: "Add `scheduledTime` (optional ISO time) to order creation (RF-PED-001)."
  → Phase 1: add `scheduledTime: z.string().time().optional()` to the create-order request
  schema in `http/orders.ts` with a `// RF-PED-001` comment → Phase 2: regenerate →
  Phase 3: Nest create-order DTO/service accepts it via the contract pipe → Phase 4: web
  create-order form binds the generated field → Phase 5: `pnpm -w typecheck` green.
- Input: "Delivery quote should also return `dentroDeCobertura: boolean` (RF-DEL-001)."
  → response schema only (server-resolved), regenerate, server fills it from the
  point-in-polygon result, web reads it from the typed response.

## Edge cases
- **Breaking change** (rename/remove a field): change the contract, regenerate, then fix
  every red type error in server and web — the compiler is your migration checklist. Do not
  add a back-compat shim in the web app that hides the contract change.
- **Money/decimals**: if you ever feel tempted to use a float, stop — see `guarani-money`.
- **Realtime event vs HTTP**: a WebSocket payload change still starts here (event schema in
  `events/`), then hand wiring to `realtime-event`.
- **Generated file in the diff looks huge**: that is expected; review the Zod source diff,
  not the generated JSON.

## References
- [references/CONTRACT-CONVENTIONS.md](references/CONTRACT-CONVENTIONS.md) — schema naming,
  branded money, event envelope, request-vs-response split, RF/RN doc comments.
