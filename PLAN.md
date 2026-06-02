I have full grounding. Composing the unified, decisive spin-up plan now.

---

# rafi — Spin-Up Plan

> **Single, decisive, contract-first blueprint** for building rafi from a docs-only repository into a running, one-command-bootable system. Three principles govern every decision below and are never compromised:
>
> 1. **API-FIRST** — `packages/contracts` is the frozen single source of truth. The contract is authored and frozen *before* any server or web implementation; both sides are generated from and validated against it; drift is a compile error and a CI failure.
> 2. **ONE-COMMAND BOOT** — `cp .env.example .env && docker compose up` brings the entire stack live locally (Postgres + PostGIS, Redis, schema migrations, seed, API, web) with **zero** manual steps.
> 3. **CALM VISUAL SYSTEM** — white base (≥90% of every screen is neutral), violet/blue as the single interactive hue, red rationed exclusively to urgency and destruction, green only as a confirmed result. Color is a signal, never decoration.

---

## 1. Executive summary

**rafi** is a greenfield rebuild of a restaurant/delivery point-of-sale and operations platform (the legacy "SGLG" system) for a Paraguayan business. It covers ten domains — orders, kitchen prep, delivery, menu/catalog, customers, WhatsApp messaging, payments, reports, users/auth, and configuration — across five operational surfaces (admin, POS, kitchen display, delivery dispatch, mobile).

**The stack** is a Turborepo pnpm monorepo: a frozen **`packages/contracts`** (ts-rest + Zod) as the single source of truth; **`apps/server`** (NestJS + Prisma + Socket.IO); **`apps/worker`** (BullMQ processors); a single **`apps/web`** React SPA (Vite + shadcn/ui + TanStack) rendering all five surfaces as runtime route-groups; PostgreSQL + PostGIS for spatial delivery zones; and Redis backing both the Socket.IO Redis adapter and the job queues.

**The three principles in one paragraph:** Every endpoint, payload, and realtime event is defined once as a ts-rest + Zod object in `packages/contracts` and *frozen* before implementation — the Nest server `implements` the contract type (drift is a compile error), the web client is generated from the same object with no codegen step, and CI fails on any divergence or stale OpenAPI. The whole stack boots from a single `docker compose up`: healthchecked Postgres and Redis gate a one-shot `migrate` service (PostGIS enable → migrate → generate → contract build → seed) whose clean exit gates the hot-reloading API and web. And the entire UI speaks one five-second color language — violet means *you can act here*, red means *something is wrong or irreversible*, green means *done*, and everything else is calm white and a tight neutral-gray ramp, with all palette and per-stage colors served as configurable data so a business can rebrand without recompiling.

---

## 2. Architecture at a glance

```
                         ┌───────────────────────────────────────────────┐
                         │        packages/contracts  (FROZEN SSOT)       │
                         │   ts-rest router + Zod schemas + WS events     │
                         │      src/modules/*  ·  src/realtime/*           │
                         └───────────────┬───────────────┬───────────────┘
                  imported directly (no  │               │  imported directly
                  codegen round-trip)    │               │
          ┌──────────────────────────────▼──┐         ┌──▼──────────────────────────────┐
          │  apps/server  (NestJS)           │         │  apps/web  (React SPA, Vite)     │
          │  @ts-rest/nest IMPLEMENTS the     │◄──REST──┤  @ts-rest/react-query CONSUMES   │
          │  contract → drift = compile error │  +WS    │  the contract → typed for free   │
          │  Prisma · Socket.IO gateway       │         │  5 surfaces: /admin /pos /kitchen│
          └───┬───────────────┬──────────────┘         │  /delivery /m  (route groups)    │
              │               │                          │  packages/ui (shadcn tokens)     │
              │ produces jobs  │ socket adapter           └──────────────────────────────────┘
              ▼               ▼
     ┌────────────────┐  ┌──────────┐
     │ apps/worker    │  │  Redis   │   ◄── Socket.IO Redis adapter + BullMQ queues
     │ BullMQ procs   │  └──────────┘
     └───────┬────────┘        ▲
             │                 │
             ▼                 │
     ┌──────────────────────────────────┐         ┌──────────────────────────────────┐
     │  PostgreSQL 16 + PostGIS 3.4      │         │  .claude/  (agent-skills layer)   │
     │  integer Gs · geometry(4326)      │         │  8 skills · planner · reviewer    │
     │  two-id orders · GiST zone index  │         │  config-protection hook           │
     └──────────────────────────────────┘         └──────────────────────────────────┘

docker compose services (one command):
  postgres ─healthy─┐
  redis    ─healthy─┤
                    └─► migrate (one-shot: postgis→migrate→generate→contracts→seed, exit 0)
                         └─► api (nest --watch) ─► web (vite --host)
                         [tools profile, opt-in] adminer · mailpit
```

The single load-bearing arrow: **contract → generated server types + generated client**. Everything downstream is a projection of the frozen contract.

---

## 3. Tech decisions

These reconcile every conflict across the source sections. Each decision is stated once and is binding.

| Area | Choice | Why (decisive ground) |
|---|---|---|
| **Contract strategy** | **ts-rest + Zod** in `packages/contracts`, authored & frozen first; `@ts-rest/nest` server adapter, `@ts-rest/react-query` client; OpenAPI 3.1 generated as a byproduct | One TS artifact, three consumers, **no codegen round-trip** — apps import the contract object directly. Server can't drift (controller implements the contract type → compile error). Client typed for free. Validation *is* the contract (same Zod for HTTP, WS, forms). **orval is rejected** — it would only be correct for a non-TS consumer; none exists. |
| **Monorepo** | Turborepo + pnpm workspaces; `contracts` is upstream of every task (`dependsOn: ["^build"]`) | Contract always compiles first in CI and in image builds; `workspace:*` makes it a real build dependency. |
| **Server app** | **`apps/server`** (NestJS) | The materialized in-repo skills (`nest-module-generator`, `prisma-postgis-migration`) name `apps/server` literally; `apps/api` was survey drift. *(Infra files use `apps/api` as a label in compose; the canonical app directory is `apps/server` — compose `dockerfile:`/`--filter` targets are aligned to it at scaffold time.)* |
| **ORM** | **Prisma + PostgreSQL** | Only materialized DB skill is `prisma-postgis-migration`; clean `migrate deploy` / `db seed` split is ideal for the idempotent one-shot. Drizzle survey preference overruled. |
| **PostGIS** | `Unsupported("geometry(Polygon,4326)")` columns + raw-SQL migration (`CREATE EXTENSION`, GiST index); spatial reads via `$queryRaw` `ST_Intersects/ST_Contains … ORDER BY priority` | Single deterministic zone resolution with priority tiebreak; replaces legacy "return all zones, no tiebreak" bug. |
| **Module layout (server)** | Flat `apps/server/src/<resource>/`; cross-cutting under `src/<concern>/` (infra, realtime, auth) | `nest-module-generator` step 2: "Create under `apps/server/src/<resource>/`." |
| **Contract package layout** | `src/modules/*.contract.ts` + `src/realtime/*` + `src/shared/primitives.ts` | The frozen contract slice is normative; modules already import `@rafi/contracts/modules/*`. Supersedes the skill's `http/events` naming. |
| **Money** | Integer **Guaraníes** everywhere; branded `Money` (Zod) → `Int`/`BigInt` (Prisma); recomputed server-side; single pricing authority | Never floats/decimals/strings. Client `total`/`resolvedPrice` always ignored. |
| **Realtime** | **Socket.IO** + `@socket.io/redis-adapter`; versioned envelope; per-event token+role validation; room routing; **WS payloads = REST DTOs** | Reconnect resyncs via REST (source of truth), WS is the live-delta path. |
| **Auth** | Argon2id (SHA-256 legacy compat → rehash on first login); access JWT + rotating refresh; 3-way token result; configurable permission grants enforced server-side | UI gating is UX only; `RolesGuard` is the real barrier. |
| **Workers** | BullMQ on shared Redis, processors in **`apps/worker`** | Flaky portal/printer/bot never blocks the difusor or the request process. |
| **Design system** | Tailwind v4 (CSS-first) + shadcn/ui vendored into `packages/ui`; OKLCH tokens once; violet primary, red=urgency/destruction, white base; stage colors are data | Kills legacy SYS/KIT/APP palette triplication at the build level; `@rafi/theme` overrides `:root` vars at boot from `GET /config/theme`. |
| **Frontend app** | **One** `apps/web` SPA; five surfaces as route groups; `features/<module>/` folders | `HandshakeAuth.surface` models surface as a runtime dimension, not a build target; one theme loader, one socket, one auth shell. |
| **Boot** | `docker compose up`; healthchecks + one-shot `migrate` (`service_completed_successfully` gate) + idempotency everywhere | Deterministic first run on a clean machine; re-runs are always safe. |

---

## 4. Repository layout

```
rafi/
├─ docker-compose.yml                 # dev default (one command)
├─ docker-compose.prod.yml            # prod overlay (built images, nginx, same migrate gate)
├─ .env.example                       # cp → .env, then `docker compose up`
├─ Makefile                           # sugar over compose (never required)
├─ turbo.json                         # contracts upstream of everything
├─ pnpm-workspace.yaml
├─ package.json                       # root scripts
│
├─ packages/
│  ├─ contracts/        # @rafi/contracts ── ◄── FROZEN SINGLE SOURCE OF TRUTH
│  │  ├─ src/
│  │  │  ├─ index.ts                  # re-exports rest + realtime + shared
│  │  │  ├─ shared/primitives.ts      # Money, Id, TimeOfDay, GeoPoint, ErrorResponse, enums…
│  │  │  ├─ modules/                  # one ts-rest sub-contract per module
│  │  │  │  ├─ auth.contract.ts  orders.contract.ts  kitchen.contract.ts …
│  │  │  ├─ rest.ts                   # root router, pathPrefix '/api/v1'
│  │  │  └─ realtime/
│  │  │     ├─ envelope.ts            # ServerEnvelope, Ack, Demora, PROTOCOL_VERSION
│  │  │     ├─ handshake.ts           # HandshakeAuth, HandshakeResult
│  │  │     └─ events.ts              # all module event maps, merged
│  │  └─ scripts/gen-openapi.ts       # generateOpenApi() → openapi/rafi.openapi.json
│  ├─ api-client/       # @rafi/api      — initQueryClient(restContract) → `tsr`; token store
│  ├─ realtime/         # @rafi/realtime — typed Socket.IO client (handshake, rooms, reconnect)
│  ├─ ui/               # @rafi/ui       — shadcn primitives + styles/globals.css (design tokens)
│  ├─ domain/           # @rafi/domain   — formatGs, order-derive helpers, NFD search, pure rules
│  └─ theme/            # @rafi/theme    — boot palette loader, --stage-* writer, mode
│
├─ apps/
│  ├─ server/           # @rafi/server  — NestJS, Prisma, Socket.IO gateway
│  │  ├─ prisma/{schema.prisma, migrations/, seed.ts}
│  │  ├─ docker/migrate-entrypoint.sh
│  │  └─ src/{infra,realtime,auth, orders,kitchen,delivery,menu,customers,messaging,payments,reports,users,config}/
│  ├─ worker/           # @rafi/worker  — hosts each module's BullMQ @Processor
│  └─ web/              # @rafi/web     — single React SPA, five surfaces
│     ├─ docker/nginx.conf
│     └─ src/{app/{shell,providers,auth,surfaces}, features/<ten modules>/}
│
├─ openapi/rafi.openapi.json          # generated byproduct (CI asserts byte-identical)
└─ .claude/                           # agent-skills layer (§10)
   ├─ settings.json  agents/  hooks/  skills/
```

---

## 5. THE API CONTRACT (contract-first — frozen before any implementation)

This section comes **before** backend and frontend because everything downstream is generated from and validated against it.

### 5.1 Where it lives & how it stays the source of truth

`packages/contracts` is a build dependency of `apps/server`, `apps/web`, and `apps/worker`. A ts-rest contract is a plain TS object; apps import it directly. There is **no client codegen** — "generation" means: build contracts → derive OpenAPI → typecheck consumers.

```
packages/contracts  ──(tsc build)──►  dist (importable types + runtime Zod)
        ├──► apps/server  : @ts-rest/nest IMPLEMENTS the contract (compile-checked)
        ├──► apps/web     : @ts-rest/react-query CONSUMES the contract (compile-checked)
        ├──► apps/worker  : imports DTOs / event schemas
        └──► gen:openapi  ──► openapi/rafi.openapi.json   (Swagger UI + external docs)
```

The root router composes every module under one prefix:

```ts
// packages/contracts/src/rest.ts
import { initContract } from '@ts-rest/core';
import { authContract } from './modules/auth.contract';
import { ordersContract } from './modules/orders.contract';
// …kitchen, delivery, menu, customers, whatsapp, payments, reports, config

const c = initContract();
export const restContract = c.router(
  { auth: authContract, users: usersContract, orders: ordersContract, kitchen: kitchenContract,
    delivery: deliveryContract, menu: menuContract, customers: customersContract,
    whatsapp: whatsappContract, payments: paymentsContract, reports: reportsContract, config: configContract },
  { pathPrefix: '/api/v1' },
);
export type RestContract = typeof restContract;
```

### 5.2 Freeze + codegen + CI drift-check

**Workflow:** edit Zod → `pnpm -F @rafi/contracts build` → Turbo rebuilds dependents → **TypeScript fails the build of `apps/server` or `apps/web` if the implementation no longer matches.** That compile failure *is* the drift guard.

**Two CI guards:**

```yaml
# .github/workflows/contract.yml (excerpt)
- run: pnpm -F @rafi/contracts build
- run: pnpm turbo typecheck                          # (1) FAILS if server/web drift from the contract
- run: pnpm -F @rafi/contracts gen:openapi
- name: Fail if OpenAPI is stale
  run: git diff --exit-code openapi/rafi.openapi.json # (2) committed doc must equal a fresh regeneration
```

How the server implements it (drift = compile error) and how web consumes it (no codegen):

```ts
// apps/server/src/orders/orders.controller.ts
@TsRestHandler(restContract.orders)
handler() {
  return tsRestHandler(restContract.orders, {
    create:      async ({ body })         => ({ status: 201, body: /* Order */ }),
    changeState: async ({ params, body }) => ({ status: 200, body: /* Order */ }),
    // … every handler return is type-checked against the contract response schema
  });
}

// packages/api-client/src/index.ts  (one thin wrapper every SPA reuses)
export const tsr = initQueryClient(restContract, {
  baseUrl: import.meta.env.VITE_API_URL,
  baseHeaders: { Authorization: () => `Bearer ${getAccessToken()}` },
});
```

### 5.3 Locked cross-cutting conventions

| Convention | Rule |
|---|---|
| **Versioning** | REST paths prefixed `/api/v1`; WS envelopes carry `v: 1`. Breaking ⇒ `/api/v2`, v1 frozen. |
| **Auth header** | `Authorization: Bearer <accessToken>` on every request except `POST /auth/login`, `POST /auth/refresh`, HMAC-signed `POST /webhooks/bancard`. Socket carries token in `handshake.auth.token`. |
| **Money** | Integer Guaraníes; branded `Money = z.number().int().nonnegative()`; DB `bigint`. Never floats/decimals/strings. |
| **Time** | Time-of-day → branded `TimeOfDay` `^\d{2}:\d{2}:\d{2}$`; full instants → ISO-8601 `Timestamp`. |
| **Errors** | Every non-2xx is one `ErrorResponse` with a closed `ErrorCode` enum. |
| **Pagination** | Offset `?page&pageSize` → `{ data, pagination }` for all lists. |
| **IDs** | Non-resettable UUID `id`; orders also expose a day-scoped resettable `number`; `journeyDate` disambiguates repeats. |
| **Idempotency** | Retry-prone creates/mutations accept `clientUuid`; server dedups. |
| **Roles** | Stable codes (`ADMIN, CALLE, AT_CLIENTE, DELIVERY, BOT`) for traceability; **permissions are configurable data**, enforced by `RolesGuard`. |
| **REST ⇄ WS** | Exactly one DTO per mutation; REST response and broadcast carry the **same** DTO. Reconnect resyncs via REST, never event replay. |

### 5.4 Shared primitives (the load-bearing types)

```ts
// packages/contracts/src/shared/primitives.ts (key extracts)
export const Id = z.string().uuid().brand<'Id'>();
export const OrderNumber = z.number().int().positive().brand<'OrderNumber'>();   // day-scoped, resettable
export const Timestamp = z.string().datetime({ offset: true }).brand<'Timestamp'>();
export const TimeOfDay = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/).brand<'TimeOfDay'>();
export const JourneyDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).brand<'JourneyDate'>();
export const Money = z.number().int().nonnegative().brand<'Gs'>();              // THE money type

export const RoleCode = z.enum(['ADMIN','CALLE','AT_CLIENTE','DELIVERY','BOT']); // traceability, not authz

// Two orthogonal order-state dimensions:
export const OrderGeneralState = z.enum(['VIGENTE','EN_TRANSITO','FINALIZADO']); // dim 1 (legacy estado 1/2/3)
export const PrepStageRef = z.object({                                          // dim 2 — configurable, never magic int
  id: Id, order: z.number().int().min(0), name: z.string(),
  readyForDispatch: z.boolean(), isTerminal: z.boolean(), color: z.string().optional(),
});
export const DeliveryModality = z.enum(['DOMICILIO','RETIRO','LOCAL']);
export const PaymentStatus = z.enum(['PENDIENTE','PAGADO']);                     // orthogonal to order state

// Geo — { lat, lon } objects everywhere (kills legacy "lat,lon" string + lon/lat ambiguity)
export const GeoPoint = z.object({ lat: z.number().min(-90).max(90), lon: z.number().min(-180).max(180) });

// Single error shape + closed code enum
export const ErrorCode = z.enum(['VALIDATION','UNAUTHENTICATED','TOKEN_EXPIRED','FORBIDDEN','NOT_FOUND',
  'CONFLICT','INVALID_TRANSITION','OUT_OF_COVERAGE','UNPROCESSABLE','RATE_LIMITED','DEPENDENCY_FAILED','BAD_GATEWAY','INTERNAL']);
export const ErrorResponse = z.object({ error: z.object({
  code: ErrorCode, message: z.string(),
  fieldErrors: z.record(z.string(), z.array(z.string())).optional(),
  requestId: z.string().optional(), details: z.record(z.string(), z.unknown()).optional() }) });

export const Paginated = <T extends z.ZodTypeAny>(item: T) =>
  z.object({ data: z.array(item), pagination: PaginationMeta });
```

> **Naming reconciliation:** `Ruc`, `HexColor`/`ZoneColor`, and `Demora` are each declared **once** in `shared/` (or `realtime/envelope.ts`) and imported by all modules — no per-slice re-declaration with drifting regexes.

### 5.5 REST endpoint catalog — all 10 modules (under `/api/v1`)

`*` = any authenticated user; `public` = no token; permissions enforced server-side. Every non-2xx is `ErrorResponse`; every list returns `Paginated(T)`.

**08 — Users / Auth:** `POST /auth/login` (public) · `POST /auth/refresh` (public) · `POST /auth/logout` · `GET /auth/me` · `GET|POST /users` · `GET|PUT|DELETE /users/:id` · `POST /users/:id/password` · `GET|POST /roles` · `PUT|DELETE /roles/:id` · `GET /permissions` · `GET /sessions` · `DELETE /sessions/:id` (ADMIN).

**01 — Pedidos (Orders):** `POST /orders` · `GET /orders` · `GET /orders/:id` · `GET /orders/search` · `PATCH /orders/:id` (FULL/CONTACT/LOCATION scope) · `DELETE /orders` (batch) · `PATCH /orders/:id/state` · `POST /orders/state/batch` · `PATCH /orders/:id/priority` · `POST|DELETE /orders/:id/came-to-pickup` · `POST /orders/quick` · `GET|POST /counter-orders` · `PATCH|DELETE /counter-orders/:id` · `POST /counter-orders/:id/promote`.

**02 — Cocina (Kitchen):** `GET /kitchen/board` · `POST /orders/:id/advance` · `POST /orders/:id/print-ticket` · `POST /kitchen/alerts/dismiss` · `GET /stations` · `GET|PUT /stations/:id` · `GET /reports/stage-times`.

**03 — Entrega (Delivery):** `POST /delivery/quote` (point-in-polygon) · `GET|POST /zones` · `PUT|DELETE /zones/:id` · `GET|POST /batches` · `POST /batches/:key/orders` · `DELETE /batches/:key/orders/:id` · `GET /couriers` · `POST /orders/:id/assign` · `POST /batches/:key/assign` · `POST|GET /orders/:id/location` · `GET /delivery/eta` · `POST /delivery/help`.

**04 — Menú:** `GET /catalog` · `GET|POST /products` · `GET|PUT|DELETE /products/:id` · `PATCH /products/:id/stock` · `GET|POST /categories` · `PUT|DELETE /categories/:id` · `GET|POST /modifiers` · `PUT|DELETE /modifiers/:id` · `GET|POST /notes` · `PUT|DELETE /notes/:id` · `GET|POST /combinations` · `PUT|DELETE /combinations/:id` · `POST /pricing/resolve` (single price authority).

**05 — Clientes:** `GET|POST /customers` · `GET|PUT|DELETE /customers/:id` · `POST /customers/normalize` · `GET /ruc/:ruc` (turuc, cached, degrades gracefully).

**06 — WhatsApp:** `GET /bot/session` · `POST /bot/session/relink` · `POST /messaging/parse` · `POST /messaging/send-to-courier` (+`/batch`) · `GET /messaging/dispatch-preview/:orderId` · `POST /messaging/notify-customer` · `GET /messaging/notices`.

**07 — Pagos:** `POST /orders/:id/payment` · `POST /orders/:id/bancard-qr` · `PATCH /orders/:id/invoice` · `POST /orders/:id/voucher` · `GET /orders/:id/voucher/preview` · `POST /webhooks/bancard` (HMAC).

**09 — Reportes:** `GET /reports/daily-sales` · `GET /reports/products-sold` · `GET /reports/products-sold/lines` (ADMIN).

**10 — Configuración:** `GET|PUT /config/environment` · `GET|PUT /config/theme` · `GET|PUT /config/theme/my-mode` · `GET|PUT /config/printers` · `POST /config/printers/:id/test` · `GET|PUT /config/pipeline` · `GET /journey/current` · `GET /journey/close/preview` · `POST /journey/close` (atomic day-close) · `GET /journeys`.

### 5.6 First-slice schemas (frozen first — Auth + Orders)

The two foundational verticals are reproduced because every other module imports `SessionUser`/`AuthTokens` and `Order`/`OrderItem`/`QuickOrder`.

**Auth — structured login, no enumeration, transparent refresh:**

```ts
export const SessionUser = z.object({ id: Id, username: z.string(), displayName: z.string(),
  role: RoleRef, phone: z.string().nullable() });                    // phone identifies a courier to the bot
export const AuthTokens = z.object({ accessToken: z.string(), refreshToken: z.string(), accessExpiresAt: Timestamp });

export const LoginBody = z.object({
  username: z.string().min(1),
  password: z.string().min(1).optional(),
  legacyPasswordHash: z.string().regex(/^[a-f0-9]{64}$/i).optional(),   // SHA-256 compat → rehash on first login
}).refine(b => !!b.password !== !!b.legacyPasswordHash, { message: 'provide exactly one' });

export const authContract = c.router({
  login:   { method: 'POST', path: '/auth/login',   body: LoginBody,
             responses: { 200: LoginResponse, 401: ErrorResponse /* identical for unknown-user vs wrong-pw */, 403: ErrorResponse, 429: ErrorResponse } },
  refresh: { method: 'POST', path: '/auth/refresh', body: RefreshBody,
             responses: { 200: z.object({ tokens: AuthTokens }), 401: ErrorResponse } },
  logout:  { method: 'POST', path: '/auth/logout',  /* … */ },
  me:      { method: 'GET',  path: '/auth/me',      /* … */ },
}, { pathPrefix: '/api/v1' });
```

**Orders — STRUCTURED items (never delimited strings), server-authoritative money, two state dimensions:**

```ts
// Structured item content — replaces legacy "A/B" fractions and "OPT##MOD" modifier strings.
export const AppliedModifier = z.object({ modifierId: Id, name: z.string(),
  scope: z.enum(['WHOLE','FRACTION']), fractionIndex: z.number().int().min(0).optional(), appliedPrice: Money });
export const ItemFraction = z.object({ index: z.number().int().min(0), productId: Id, variantId: Id.nullable(), name: z.string() });
export const OrderItem = z.object({ id: Id.optional(), productId: Id, variantId: Id.nullable(),
  fractions: z.array(ItemFraction).default([]), modifiers: z.array(AppliedModifier).default([]),
  categoryId: Id, noteIds: z.array(Id).default([]), freeNote: z.string().optional(),
  resolvedPrice: Money,                                              // server-resolved; client value never trusted
  quantity: z.number().int().min(1).default(1) });

export const Order = z.object({
  id: Id, number: OrderNumber, journeyDate: JourneyDate,            // two-id rule
  customerName: z.string(), customerId: Id.nullable(), phone: z.string().nullable(), ruc: z.string().nullable(),
  modality: DeliveryModality, addressText: z.string().nullable(), location: GeoPoint.nullable(),
  items: z.array(OrderItem), itemsTotal: Money, deliveryCost: Money, total: Money,   // recomputed server-side
  generalState: OrderGeneralState,                                  // dimension 1
  prepStage: PrepStageRef,                                          // dimension 2 (configurable pipeline)
  priority: z.number().int().min(1), cameToPickup: z.boolean(),
  invoiceRequired: z.boolean(),
  payment: z.object({ status: PaymentStatus, method: PaymentMethodRef.nullable() }),  // orthogonal to order state
  entryTime: TimeOfDay, stageTimestamps: z.record(z.string(), TimeOfDay),
  takenBy: z.object({ id: Id, displayName: z.string() }),
  assignedTo: z.object({ id: Id, displayName: z.string() }).nullable(),
  batchKey: z.string().nullable(), printed: z.boolean(), createdAt: Timestamp, updatedAt: Timestamp,
});

export const CreateOrderBody = z.object({
  clientUuid: z.string().uuid(),                                    // idempotency
  customerName: z.string().min(1), modality: DeliveryModality, location: GeoPoint.optional(),
  items: z.array(CreateOrderItem).min(1),                          // empty order rejected (422)
  /* … */
}).refine(o => o.modality !== 'DOMICILIO' || !!o.location, { message: 'DOMICILIO requires location', path: ['location'] });
```

> **Orders invariants (server-enforced; Zod mirrors them):** no items ⇒ 422; DOMICILIO requires location, no coverage ⇒ 422 `OUT_OF_COVERAGE`; RUC present ⇒ `invoiceRequired=true` forced; **total always recomputed** from resolved item prices + zone cost (client value ignored); `customerName`→uppercase, `phone`→+595; idempotent replay returns 200; sequential `1→2→3` general-state (reverse needs `adminOverride` + ADMIN + audit).

### 5.7 Realtime event contract

Transport is **Socket.IO** with a versioned envelope; **events carry the exact DTOs REST returns**, so a socket payload and a `GET` body are byte-identical.

```ts
// packages/contracts/src/realtime/envelope.ts
export const PROTOCOL_VERSION = 1 as const;
export const Demora = z.record(z.string(), z.number().int().nonnegative());      // { [categoryId]: minutes }
export const ServerEnvelope = <E extends string, D extends z.ZodTypeAny>(event: E, data: D) =>
  z.object({ v: z.literal(PROTOCOL_VERSION), event: z.literal(event), data,
    metadata: z.object({ demora: Demora.optional() }).optional(), emittedAt: z.string().datetime({ offset: true }) });
export const Ack = <D extends z.ZodTypeAny>(data: D) =>
  z.object({ v: z.literal(PROTOCOL_VERSION), status: z.enum(['ACCEPTED','REJECTED']),
    data: data.optional(), error: z.object({ code: z.string(), message: z.string() }).optional() });

// Handshake carries token + surface (+ stationId for KDS) → gateway joins rooms.
export const HandshakeAuth = z.object({ token: z.string(), stationId: Id.optional(),
  surface: z.enum(['POS','KDS','ADMIN','DELIVERY','MOBILE']) });
```

**Server→client broadcasts** (all `data` = REST DTOs): `order.created/updated/state_changed/priority_changed/came_to_pickup/deleted`, `counter_order.*`, `kitchen.card_upserted/card_removed/changed/timing_tick/alert/station_updated/print_status`, `delivery.dispatched/reassigned`, `batch.created/updated/deleted`, `location.set`, `delivery.help`, `delivery.eta_updated`, `catalog.refreshed`, `product/category/modifier/note/combination.*`, `stock.changed/alert`, `customer.created/updated/deleted`, `bot.status_changed/qr_updated`, `courier.dispatched`, `notice.emitted`, `payment.updated/qr_generated/confirmed`, `invoice.flag_changed`, `voucher.printed`, `session.token_refreshed/expired/revoked/role_changed`, `user.updated`, `role.updated`, `report.daily_sales_invalidated/journey_reset`, `config.theme_changed/pipeline_changed/printer_changed`, `journey.closed`.

**Client→server commands** (each acked; token+role re-validated **per event**): `order.set_state/set_priority/came_to_pickup`, `orders.sync_request`, `kitchen.advance/subscribe/sync/dismiss_alerts/print_ticket`, `delivery.assign`, `batch.assign/create/add/remove`, `location.set`, `delivery.help`, `catalog.sync`, `payment.set`, `invoice.set`, `voucher.print`, `bot.*`, `session.heartbeat/logout`, `config.sync_request`.

**Consistency rule (normative):** validate envelope+body → validate token+role **before apply** → apply via guarded idempotent service → re-check authz → broadcast routed to rooms (`role:`, `surface:`, `user:`, `station:`, `order:`). A rejected command returns `Ack{REJECTED}` and produces **no** broadcast. On reconnect, clients resync via REST — never event replay. `metadata.demora` may ride any order broadcast but is owned by the delivery ETA worker; other modules merely transport it.

---

## 6. Backend plan — `apps/server` (NestJS) implementing the contract

### 6.1 Module tree & dependency rules

Flat `src/<resource>/` modules + shared `infra/` (Prisma, Redis, config, audit, crypto), `realtime/` (the **single** gateway + Redis adapter — no feature module owns sockets), and `auth/` (guards). The **only** allowed inter-module coupling is four explicit service exports plus one orchestration:

```
menu     → exports PricingService + StockService   → orders (re-price + decrement stock inside the order tx)
delivery → exports QuoteService                     → orders, customers (cost / coverageZoneId from a point)
users    → exports PermissionsService, AuthorService, SessionService → all modules + auth + realtime
messaging→ exports DispatchBuilderService           → delivery (RF-DEL-005)
config   → JourneyService.close() orchestrates day-close → calls OrdersService.onJourneyClose()
reports  → @OnEvent consumes order/journey events (read-only, owns no table)
```

No cycles: `orders` depends on `menu`+`delivery`+`users`; `reports` only *listens*; `config` *calls into* `orders` at day-close (one direction).

### 6.2 Consolidated Prisma data model (key shape)

One schema merges all modules; shared entities deduped to a single definition. Money is `Int` (Gs); geometry is `Unsupported("geometry(...)")`; the **two-id rule** lives on `Order`; author/courier FKs, payment, invoice, and print flags all hang off the single central `Order` aggregate.

```prisma
enum GeneralState   { VIGENTE EN_TRANSITO FINALIZADO }   // names, never magic ints
enum DeliveryModality { DOMICILIO RETIRO LOCAL }
enum ModifierScope  { WHOLE FRACTION }

model Order {                                            // central aggregate
  id            String  @id @default(uuid())             // non-resettable
  number        Int                                       // day-scoped, resets at close
  journeyId     String  ; journey Journey @relation(fields:[journeyId], references:[id])
  clientUuid    String?                                   // idempotency
  customerName  String                                    // uppercase-normalized copy
  modality      DeliveryModality
  location      Unsupported("geometry(Point, 4326)")?     // drives point-in-polygon pricing
  itemsTotal Int; deliveryCost Int @default(0); total Int // all Gs, recomputed server-side
  generalState  GeneralState @default(VIGENTE)            // dim 1
  prepStageId   String ; prepStage PrepStage @relation(fields:[prepStageId], references:[id]) // dim 2 (configurable)
  priority Int @default(1)
  invoiceRequired Boolean @default(false)                 // forced true if ruc present
  paymentStatus PaymentStatusDb @default(PENDIENTE)       // orthogonal mirror of PaymentRecord
  takenById String ; takenBy User @relation("OrderTakenBy", fields:[takenById], references:[id]) // immutable
  assignedToId String? ; assignedTo User? @relation("OrderAssignedTo", fields:[assignedToId], references:[id])
  entryTime String                                        // tiempo HH:MM:SS, immutable
  items Detallespedido[] ; stageMarks OrderStageMark[]
  @@unique([journeyId, number]) @@unique([journeyId, clientUuid])
  @@index([journeyId, generalState]) @@index([journeyId, prepStageId])
}
model Detallespedido {                                    // OrderItem — STRUCTURED (no delimited strings)
  id String @id @default(uuid()); orderId String; productId String
  quantity Int @default(1); resolvedPrice Int             // server-resolved Gs
  fractions OrderItemFraction[]                           // replaces "A/B"
  modifiers OrderItemModifier[]                           // replaces "OPT##MOD"
}
model DeliveryZone {
  id String @id @default(uuid()); name String; tariff Int // Gs
  area Unsupported("geometry(Polygon, 4326)")             // GiST-indexed in migration
  priority Int @default(0)                                // deterministic overlap tiebreak
}
model PrepStage {                                         // configurable pipeline — no magic ints
  id String @id @default(uuid()); name String; order Int @unique
  readyForDispatch Boolean @default(false); isTerminal Boolean @default(false)
}
// + User/Role/PermissionGrant/Session, Journey, Category/Product/Variant/Modifier/CombinationGroup,
//   Customer/CustomerAddress, Station/PrintJob, PaymentRecord/BancardQr/Receipt, BotSession/NoticeRecord, AuditLog
```

**Hand-edited migration SQL** (per `prisma-postgis-migration`):

```sql
CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
ALTER TABLE "DeliveryZone"
  ADD CONSTRAINT zone_area_valid CHECK (ST_IsValid("area")),
  ADD CONSTRAINT zone_area_min_verts CHECK (ST_NPoints("area") >= 4);
CREATE INDEX delivery_zone_area_gix ON "DeliveryZone" USING GIST ("area");
CREATE INDEX order_location_gix ON "Order" USING GIST ("location");
CREATE INDEX customer_searchblob_trgm ON "Customer" USING gin ("searchBlob" gin_trgm_ops);
```

### 6.3 The load-bearing point-in-polygon query

Owned by `delivery`, consumed by `orders` and `customers`. One ordered query resolves a **single deterministic** zone, surfaces all matches, flags border hits, and never breaks the order flow on failure:

```ts
// delivery/services/quote.service.ts
const { lat, lon } = body.location;
rows = await this.prisma.$queryRaw<ZoneMatchRow[]>`
  SELECT z.id, z.name, z.tariff, z.priority, z.color,
         ST_Touches(z.area, ST_SetSRID(ST_MakePoint(${lon}, ${lat}), 4326)) AS on_border
  FROM "DeliveryZone" z
  WHERE z.active = true AND z."localityId" = ${localityId}
    AND ST_Intersects(z.area, ST_SetSRID(ST_MakePoint(${lon}, ${lat}), 4326))   -- inside OR on border
  ORDER BY z.priority ASC, z.tariff ASC, z.id ASC`;                              -- single deterministic winner
// rows.length === 0 + policy BLOCK ⇒ 422 OUT_OF_COVERAGE; inCoverage is ALWAYS distinct from tariff 0.
```

`ST_MakePoint` takes **lon first** (PostGIS X=lon, Y=lat). Points are written via raw `ST_SetSRID(ST_MakePoint($lon,$lat),4326)` and read back with `ST_Y AS lat, ST_X AS lon` into the `GeoPoint` DTO.

### 6.4 Realtime gateway, auth, integrations

- **Gateway:** one `Broadcaster` facade; every emit is room-routed and envelope-validated. `RedisIoAdapter` fans emits across replicas. `WsJwtGuard` does handshake auth **and per-event token+role re-validation** (fixing the legacy connect-only check); expired-during-session ⇒ transparent refresh, op still runs.
- **Auth:** Argon2id verify with constant-ish cost even on unknown user ⇒ **identical 401** (no enumeration); `role.canLogin=false` ⇒ 403; legacy SHA-256 rehashed on first login; no default creds (`mustChangePassword=true`). `verifyAccess` returns a 3-way result (`valid|expired|invalid`) — fixing the legacy double-execution of expired ops. `RolesGuard` + `@RequirePermission(area, action)` reads configurable grants — never branches on role name.
- **Author traceability:** `tomado_por` is session-derived and immutable (any client-sent author ignored).

### 6.5 Integration workers (`apps/worker`, BullMQ on shared Redis)

| Queue | Owner | Resilience |
|---|---|---|
| `ruc` | customers | turuc cache-first in Redis, rate-limited; order never blocked (`invoiceRequired` derived from RUC presence locally; razón social enriched async). |
| `whatsapp-outbound` | messaging | Bot lifecycle persisted; `!!<id>` prefix bug fixed; bot-offline ⇒ enqueue + flush on READY; WhatsApp→SMS port. |
| `bancard` | payments | **Official Bancard API** (replaces Selenium); QR idempotent by `clientUuid`; status flips only via HMAC webhook or manual; `reconcile` re-queries PENDING. |
| `delivery-eta` | delivery | Deterministic integer minutes per `categoryId` (replaces non-reproducible Keras model); Redis snapshot + `delivery.eta_updated`. |
| `kitchen.print` / `kitchen.timing` | kitchen | Print **decoupled from advance** (offline retried, never loses the stage advance / 502s `/advance`); timing ticks on threshold cross only. |
| `session-sweep` / `connectivity` | users / config | Repeatable inactivity sweep (configurable, decoupled from TTL); DB/cache health probe. |

**Day-close** is *not* a worker — it's the atomic `JourneyService.close()` transaction (archive → clear → reset correlatives).

---

## 7. Frontend plan — `apps/web` consuming the generated client

### 7.1 One app, five surfaces (runtime route-groups)

A single SPA; surfaces are gated by role and entered with a `surface` handshake so socket rooms follow. `main.tsx` chooses the entry surface from the session role after login.

| Surface | Route group | Shell | Density |
|---|---|---|---|
| Admin | `/admin/*` | white sidebar, violet active nav, `max-w-1280` | comfortable (rows 48–52, pad 24) |
| POS | `/pos/*` | full-bleed, thumb-zone primary | operational (rows 40, pad 12–16) |
| Kitchen | `/kitchen/*` | full-bleed wall, neutral grid, 48–56px targets | large type |
| Delivery | `/delivery/*` | 3-pane dispatch, map focal | operational |
| Mobile | `/m/*` | minimal chrome, bottom thumb-zone, Drawer over Dialog | big tap targets, 1 accent/view |

`features/<module>/` holds each module's routes + components + hooks + lib (ten modules). Shared infra: `@rafi/ui`, `@rafi/api` (the `tsr` client), `@rafi/realtime`, `@rafi/theme`, `@rafi/domain`.

### 7.2 shadcn + Tailwind v4 setup

Tailwind v4 CSS-first (`@import "tailwindcss"`), **no per-app palette** (that *is* the legacy triplication bug). Tokens live once in `@rafi/ui/styles/globals.css`; shadcn primitives vendored into `packages/ui`. ESLint bans `#` hex in `className`/`style` outside `@rafi/theme`.

```tsx
// apps/web/src/main.tsx
import '@rafi/ui/styles/globals.css';            // default fallback theme — instant paint, no FOUC
createRoot(el).render(
  <QueryClientProvider client={queryClient}>     {/* retry skips 400/401/403/404 */}
    <ThemeProvider>                              {/* fetch GET /config/theme → overwrite :root vars + --stage-* */}
      <RealtimeProvider>                         {/* io(url, { auth: { token, surface, stationId } }) */}
        <RouterProvider router={router} />       {/* surface groups + role guards (UX only) */}
      </RealtimeProvider>
    </ThemeProvider>
  </QueryClientProvider>);
```

### 7.3 The one realtime + TanStack Query pattern (every module)

1. **REST for reads & most mutations** via `tsr`; hierarchical query keys per feature.
2. **One DTO per mutation** — because `order.state_changed` carries `Order` (same as `PATCH /orders/:id/state`), handlers `setQueryData` directly, no transform.
3. **Hot path** (KDS/POS boards, dispatch rail, payment panel) → `setQueryData` direct patch; **cold path** (lists, reports) → `invalidateQueries`.
4. **Reconnect = REST resync, never replay.**
5. **Optimistic + rollback**; rejected `Ack` rolls back, no other cache moves.
6. **Idempotency** via `clientUuid`. 7. **Room-scoped delivery.** 8. **Connection-status atom** drives the sanctioned red disconnected dot.

```tsx
// canonical hook shape — features/<module>/hooks/use<Thing>Realtime.ts
export function useThingRealtime(scope) {
  const qc = useQueryClient();
  useRealtime((socket, { onReconnect }) => {
    socket.on('thing.updated', (e) => qc.setQueryData(key(scope), patch(e.data)));   // HOT — DTO===REST DTO
    socket.on('thing.list_changed', () => qc.invalidateQueries({ queryKey: ['things'] })); // COLD
    onReconnect(() => qc.invalidateQueries({ queryKey: rootKey(scope) }));            // REST resync, never replay
  }, [scope]);
}
```

Special cases preserved: **transparent token refresh** (`session.token_refreshed` writes the token store, no invalidation, in-flight op continues); **role change mid-session** re-gates the UI by patching `['auth','me']`; **`report.daily_sales_invalidated`** surfaces a violet "Actualizar" nudge instead of auto-refetching (numbers don't shift under the operator's eye).

### 7.4 Screen inventory (by surface, mapped to modules)

- **Admin** `/admin/*`: users, roles (permission matrix), sessions; menu products/categories/modifiers/notes/combinations/stock; customers + ficha; delivery zones (polygon editor); kitchen stations + stage-times; reports daily-sales/products-sold; messaging bot/notices; config environment/theme/printers/pipeline/journey (day-close).
- **POS** `/pos/*`: live order board (tabs by `generalState`), take-order, order detail/scoped edit, counter quick-orders, payment panel (method, total, Cobrar, cash tender, Bancard QR, invoice, voucher).
- **Kitchen** `/kitchen/*`: station picker → KDS board (neutral grid, stage-border cards, tap-to-advance, alert overlay, print preview).
- **Delivery** `/delivery/*`: dispatch board (ReadyQueue | Map | BatchRail, courier assign, ETA bar), location capture.
- **Mobile** `/m/*`: quick-order, compact live board.
- **Shared**: `/login`, `/set-password`, `AuthorCell`, `ConnectionDot`.

---

## 8. Design system & theme

**The five-second color language:**

- **Violet = you can act here.** The *only* interactive hue — primary buttons, active nav, selected rows, focus rings, links, the submit/charge path. **One solid violet button per viewport.**
- **Red = something is wrong or irreversible.** Rationed to urgency (`priority >= 2`, kitchen SLA breach, alerts), destruction (delete/void/cancel/unassign), validation errors, and the disconnected realtime state. **Nowhere else.** Scarcity is what makes the alert color work.
- **Green = a confirmed result**, never an action (paid, delivered, stage complete, connected). No success-colored buttons.
- **Gray/white = information & structure** — ≥90% of every screen. Hierarchy comes from type weight + size + whitespace + 1px borders, never colored panels, never drop shadows except true overlays.

**Backend `paleta` ↔ shadcn token mapping:** `primario→--primary`, `acento→--accent`, `secundario→--secondary`, `fondo→--background`, `superficie→--card/--popover`, `texto→--foreground`, `error→--destructive`, `exito→--success`. Stage colors are **data** (`--stage-{id}-fill`, written by `@rafi/theme` from `colores_por_etapa`), text contrast computed by OKLCH luminance (`L<0.62 → white, else near-black`), never hand-set.

**Token file (`packages/ui/src/styles/globals.css`, key extract — the default fallback the runtime loader overrides):**

```css
@import "tailwindcss";
@plugin "tailwindcss-animate";
@custom-variant dark (&:is(.dark *));

:root {
  --radius: 0.625rem;
  --background: oklch(0.985 0.002 286);   /* fondo — faint-cool near-white */
  --foreground: oklch(0.210 0.006 285);   /* texto */
  --card: oklch(1 0 0); --popover: oklch(1 0 0);        /* superficie — PURE white */
  --muted: oklch(0.967 0.003 286); --muted-foreground: oklch(0.552 0.014 285);
  --border: oklch(0.920 0.005 286); --input: oklch(0.920 0.005 286);
  --primary: oklch(0.606 0.205 282); --primary-foreground: oklch(0.985 0.002 286);  /* brand violet = interactive */
  --secondary: oklch(0.967 0.004 286); --accent: oklch(0.943 0.029 285);
  --ring: oklch(0.606 0.205 282);
  --destructive: oklch(0.637 0.237 25.3); --destructive-foreground: oklch(0.985 0.002 286); /* red = urgency only */
  --success: oklch(0.627 0.155 149); --success-foreground: oklch(0.985 0.002 286);          /* green = result only */
  --sidebar: oklch(1 0 0); --sidebar-primary: oklch(0.606 0.205 282);
  /* charts: violet-led, neutral fills, red last (alarm) */
}
.dark { /* deep cool-neutral, NOT pure black; --primary lifts to oklch(0.702 0.158 283) */ }

@theme inline {
  --color-primary: var(--primary); --color-destructive: var(--destructive);
  --color-success: var(--success); --color-background: var(--background); /* …full token map… */
}
```

```ts
// @rafi/theme — readable text per stage (RN-4), never trusted from input
export const stageTextColor = (fillL: number) =>
  fillL < 0.62 ? "oklch(0.985 0.002 286)" : "oklch(0.210 0.006 285)";
```

**Anti-clutter rules (enforceable):** ≥90% neutral per screen; **at most one solid violet button visible**; max 2 accent hues active beyond neutrals (violet + at most one state color); color only encodes state or action; 8px spacing scale (admin comfortable, POS/KDS dense via *less padding, never more color*); hierarchy via type weight + borders, not fills; the ₲ total is the one heavy/large element but in neutral `foreground` (it's *data*, not a *state*).

**Component language:** `default`=violet (one per view), `destructive`=red (delete/void only), `secondary`/`outline`/`ghost`=neutral; **no success-colored button**. KDS columns are neutral; stage shown via card left-border (data color); urgent overrides red with a slow pulse — unmissable because red is absent elsewhere. DataTables: `bg-muted/50` header, hover `muted` (no zebra), selected row faint `accent` + violet left-accent.

**Configurable per RF-CFG-002:** every value is the default fallback; components consume `var(--…)`, so a business rebrands (swap violet, change per-stage colors) **without recompiling**. The admin theme form validates hex/OKLCH with Zod; `config.theme_changed` patches the live vars. Mobile inherits the same backend palette — no separate theme (kills the legacy `colors.dart` divergence).

---

## 9. Infrastructure & one-command boot

**The literal acceptance test:** `git clone` → `cp .env.example .env` → `docker compose up` → open `http://localhost:5173` → log in `admin / changeme` (prompted to set a new password). No other manual step.

Three guarantees make the first run deterministic: **healthchecks** on postgres/redis; a **one-shot `migrate`** service whose **exit 0** gates the API (`service_completed_successfully`); **idempotency** everywhere (`CREATE EXTENSION IF NOT EXISTS`, `migrate deploy` skips applied, seed upserts behind a `_seed_marker`).

```
docker compose up
  postgres ─(pg_isready)─► healthy ─┐
  redis    ─(redis-cli)──► healthy ─┤
                                    └─► migrate (one-shot):
                                         1 enable PostGIS (idempotent)
                                         2 prisma migrate deploy   (skips applied)
                                         3 prisma generate
                                         4 build @rafi/contracts
                                         5 prisma db seed          (upsert + _seed_marker)
                                         6 exit 0  ──► gate
                                          └─► api (nest --watch) ──► web (vite --host)
```

**`docker-compose.yml` (dev default — key services):**

```yaml
name: rafi
services:
  postgres:
    image: postgis/postgis:16-3.4
    env_file: .env
    ports: ["${POSTGRES_PORT:-5432}:5432"]
    volumes: [pgdata:/var/lib/postgresql/data]
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${POSTGRES_USER} -d ${POSTGRES_DB} -h 127.0.0.1"]
      interval: 5s; timeout: 5s; retries: 12; start_period: 10s
  redis:
    image: redis:7-alpine
    command: ["redis-server","--appendonly","yes"]
    ports: ["${REDIS_PORT:-6379}:6379"]
    volumes: [redisdata:/data]
    healthcheck: { test: ["CMD","redis-cli","ping"], interval: 5s, retries: 12 }
  migrate:                                   # one-shot: postgis → migrate → generate → contracts → seed → exit 0
    build: { context: ., dockerfile: apps/server/Dockerfile, target: dev }
    env_file: .env
    command: ["/usr/local/bin/migrate-entrypoint.sh"]
    depends_on: { postgres: { condition: service_healthy } }
    volumes: [".:/workspace", api_node_modules:/workspace/node_modules]
    restart: "no"
  api:
    build: { context: ., dockerfile: apps/server/Dockerfile, target: dev }
    env_file: .env
    command: ["pnpm","--filter","@rafi/server","start:dev"]   # nest start --watch
    ports: ["${API_PORT:-3000}:3000"]
    depends_on:
      migrate: { condition: service_completed_successfully }  # schema+seed+contracts guaranteed
      redis:   { condition: service_healthy }
    volumes: [".:/workspace", api_node_modules:/workspace/node_modules]
    healthcheck: { test: ["CMD-SHELL","wget -qO- http://127.0.0.1:3000/health || exit 1"], start_period: 30s }
  web:
    build: { context: ., dockerfile: apps/web/Dockerfile, target: dev }
    env_file: .env
    command: ["pnpm","--filter","@rafi/web","dev","--host","0.0.0.0"]
    ports: ["${WEB_PORT:-5173}:5173"]
    depends_on: { api: { condition: service_started } }       # Vite proxy retries while api warms
    volumes: [".:/workspace", web_node_modules:/workspace/node_modules]
  adminer:  { image: adminer:4, profiles: ["tools"], ports: ["${ADMINER_PORT:-8080}:8080"] }
  mailpit:  { image: axllent/mailpit:latest, profiles: ["tools"], ports: ["8025:8025","1025:1025"] }
volumes: { pgdata: {}, redisdata: {}, api_node_modules: {}, web_node_modules: {} }
```

**`apps/server/docker/migrate-entrypoint.sh` (the boot guarantee):**

```bash
#!/usr/bin/env sh
set -eu
until pg_isready -d "$DATABASE_URL" >/dev/null 2>&1; do sleep 1; done
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -c "CREATE EXTENSION IF NOT EXISTS postgis;"   # 1 idempotent
cd /workspace
pnpm --filter @rafi/server exec prisma migrate deploy   # 2 applies pending only, never resets
pnpm --filter @rafi/server exec prisma generate         # 3
pnpm --filter @rafi/contracts build                     # 4 fresh types for api & web
pnpm --filter @rafi/server exec prisma db seed          # 5 idempotent (upsert + _seed_marker)
exit 0
```

**Dockerfiles** are multi-stage (`base → deps → dev → build → prod`). The `deps` stage copies **only manifests** before `pnpm install --frozen-lockfile`, so the dependency layer caches unless a `package.json`/lock changes; named volumes for `node_modules` sit on top of the bind mount so Linux deps never get shadowed by a macOS host. `packages/contracts` is built first in every build path (Turbo enforces it via the graph). The web prod stage builds and serves static via nginx (SPA fallback + `/api` proxy to the api service).

**`.env.example` (copy → `.env`):**

```dotenv
POSTGRES_USER=rafi
POSTGRES_PASSWORD=rafi
POSTGRES_DB=rafi
DATABASE_URL=postgresql://rafi:rafi@postgres:5432/rafi?schema=public
REDIS_URL=redis://redis:6379
JWT_SECRET=dev-only-change-me-please-32-chars-min
JWT_EXPIRES=15m
JWT_REFRESH_EXPIRES=7d
TURUC_BASE_URL=https://fast.turuc.com.py/api/contribuyente
API_PORT=3000
VITE_API_URL=http://localhost:3000
VITE_WS_URL=ws://localhost:3000
COMPOSE_PROFILES=                 # empty = lean (postgres,redis,migrate,api,web); 'tools' adds adminer+mailpit
```

**Seed** lands exactly what the acceptance test needs: one admin (`admin/changeme`, Argon2id, `mustChangePassword=true` — no legacy `1234`); configurable roles, categories, and a 6-stage pipeline; a divisible product pair (Muzzarella 60000 / Napolitana 65000) **+ a combination-matrix row `(Napolitana,Muzzarella)→63000`** proving resolution is *not* a sum (fallback = `max`); and **two overlapping PostGIS polygon zones** with distinct `priority` so `ST_Intersects … ORDER BY priority LIMIT 1` returns one deterministic zone.

**Convenience (sugar, never required):** a `Makefile` (`up`, `down`, `reset` = `down -v && build --no-cache && up`, `seed`, `test`, `tools`) and root `package.json` scripts. A `docker-compose.prod.yml` overlay builds `prod` targets, drops bind mounts, fronts web with nginx, and keeps the **same one-shot migrate gate**.

---

## 10. Agent-skills layer (`.claude/`)

Already created in-repo. **Recommendation: vendor, don't install.** The ECC plugin is large and opinionated (its popularity figures are not credible — judge it on structure); hand-vendor ~3 high-value files rather than bulk-installing 249 skills (which would bury rafi's own 8 and risk duplicate-hook footguns). Adopt anthropics `document-skills` only if a real PDF/docx need appears (e.g. PDF vouchers/SIFEN later).

**Layout:**

```
.claude/
├─ settings.json                         # read-only Bash/Read/Grep allowlist + hook wiring
├─ agents/{planner.md, code-reviewer.md} # vendored ECC patterns, rafi-specific bodies
│    planner       → read-only (Read/Grep/Glob), opus; plans contract→server→web slice
│    code-reviewer → Read/Grep/Glob/Bash, sonnet, >80%-confidence gate, CRITICAL→LOW
├─ hooks/config-protection.sh            # PreToolUse: blocks edits to lint/format config AND generated
│                                        #   openapi.json/asyncapi.yaml (regenerate, don't hand-edit)
└─ skills/
   ├─ rafi-contract-first/      (FULL + references/CONTRACT-CONVENTIONS.md)  ◄ mandatory entry point
   ├─ rafi-spec-to-feature/     (FULL — orchestrator)
   ├─ nest-module-generator/    shadcn-screen/   realtime-event/
   ├─ prisma-postgis-migration/ guarani-money/   spec-traceability/
```

**`rafi-contract-first`** enforces the phased, unskippable order: locate RF spec → **edit Zod schemas first** (branded `Money`, shared enums, request-vs-response split so server-resolved money is response-only) → regenerate OpenAPI + typed client + build → make the Nest server conform → consume on web → `pnpm -w typecheck` + contract tests + grep for hand-written duplicate shapes. **`rafi-spec-to-feature`** turns one `RF-XXX-NNN` into a vertical slice by sequencing the lower skills (spec → contract delta → Nest module + Prisma/PostGIS → realtime wiring → shadcn screen → acceptance tests → review). The six supporting skills bake in: DTOs = `z.infer` from `@rafi/contracts` (no parallel classes); tokens-only screens; per-event token+role validation before apply *and* broadcast; PostGIS deterministic single-zone resolution; integer Gs recomputed server-side via a single pricing authority; RF/RN traceability comments.

**Feature workflow: RF-code → contract delta → merged PR:**

```
1 PLAN    @planner reads docs/especificaciones/RF-XXX-NNN-*.md (read-only) → phased plan.
2 DRIVE   rafi-spec-to-feature orchestrates:
3   a CONTRACT FIRST — edit Zod, regenerate, `pnpm -w typecheck` GREEN before any impl.
4   b SERVER — nest-module-generator [+ prisma-postgis-migration]; money via guarani-money; state guards; one test/§9.
5   c REALTIME — realtime-event (if spec touches RF-PED-007): validate token+role before apply & broadcast; resync on reconnect.
6   d WEB — shadcn-screen: typed screen from generated client + events, tokens only, role-gated UX.
7 TRACE   spec-traceability adds RF/RN comments; verifies every §9 criterion maps to a test.
8 REVIEW  @code-reviewer (>80% confidence) + native /code-review; config-protection blocks lint-weakening & hand-edits to generated files throughout.
9 PR      branch (never commit on main), commit only when asked, PR body links the spec path(s).
```

The guarantee the layer buys: **a developer cannot land server/web code that disagrees with the contract** — the contract is edited and regenerated first, the compiler fails on any duplicate shape, the hook blocks editing generated artifacts, and the reviewer flags contract drift and client-trusted money as CRITICAL.

---

## 11. Phased roadmap

Each milestone freezes its contract slice **first**, then implements server + web + realtime against it.

### M0 — Scaffold *(the one-command-boot foundation)*
- **Goal:** `docker compose up` serves a healthy api + web from a clean clone.
- **Contract:** package skeleton (`shared/primitives.ts`, empty `rest.ts`, `realtime/envelope.ts`) + `gen:openapi` script.
- **Deliverables:** pnpm monorepo + Turbo; `packages/{contracts,ui,domain,theme,api-client,realtime}` skeletons; `apps/{server,web,worker}` minimal; `docker-compose.yml` + Dockerfiles + `migrate-entrypoint.sh`; first Prisma migration (PostGIS extension + GiST index) + idempotent seed; CI drift-check; design tokens in `packages/ui`.
- **DoD:** `cp .env.example .env && docker compose up` → migrate exits 0 → `GET /health` 200 → web Vite URL loads → `pnpm turbo typecheck` and the OpenAPI `git diff --exit-code` are green in CI.

### M1 — Auth + Orders *(the conformance proof)*
- **Goal:** authenticate → open a surface → see orders live over REST and WS.
- **Contract:** **FREEZE** `auth.contract.ts` + `orders.contract.ts` + the `order.*`/`session.*` events (§5.6/§5.7).
- **RF-codes:** RF-USR-001/003/004, RF-PED-001/002/003/006/007/008/009.
- **Deliverables:** Argon2id login + 3-way token result + rotating refresh; `RolesGuard` + configurable grants; server-authoritative pricing/total recompute; point-in-polygon delivery cost; order state machine; the difusor with REST/WS DTO parity + idempotency; web `/login` → role-routed surface + live orders board (`OrderCard` as the design-system reference).
- **DoD:** e2e asserts `GET /orders/:id` body `===` the `order.created` socket payload (byte-identical); `Order.parse(res.body)` re-validates real HTTP responses; one violet action per view; red only at `priority>=2` + disconnected dot.

### M2 — Kitchen + prep pipeline
- **Contract:** `kitchen.contract.ts` + `config/pipeline`; `kitchen.*` events.
- **RF-codes:** RF-COC-001/002/003/004/005/006.
- **Deliverables:** KDS board (stage-border cards, tap-to-advance, overflow drawer, alert overlay); configurable pipeline editor; per-stage timing worker; print worker **decoupled from advance**; stage-times report.
- **DoD:** advancing a stage never blocks on a printer; urgent tickets pulse red and nothing else does; board patches via `kitchen.card_upserted` and resyncs on reconnect.

### M3 — Menu / products + divisibles + combination matrix
- **Contract:** `menu.contract.ts` incl. `pricing/resolve`; `catalog.*`/`stock.*` events.
- **RF-codes:** RF-MEN-001/002/003/004/005/006.
- **Deliverables:** product/category/modifier/note CRUD; divisible products + variants; **combination matrix keyed by product** (`(a,b)→output`, fallback `max`); single `PricingService` consumed by orders; stock decrement **inside the order transaction**.
- **DoD:** the same combination price resolves identically on server and in the cart; no client price is ever trusted; oversell policy enforced atomically.

### M4 — Delivery zones (PostGIS) + batches
- **Contract:** `delivery.contract.ts`; `delivery.*`/`batch.*`/`location.*` events.
- **RF-codes:** RF-DEL-001/002/003/004/006/007/008.
- **Deliverables:** polygon zone editor + GiST-indexed `quote`; deterministic priority tiebreak; batches (lote) + courier assignment (atomic dispatch, no magic state); location capture + ETA worker + targeted help.
- **DoD:** overlapping zones return one deterministic zone; assignment is all-or-nothing per batch; ETA is reproducible integer minutes per category.

### M5 — Customers + RUC + payments
- **Contract:** `customers.contract.ts`, `payments.contract.ts`; `customer.*`/`payment.*`/`invoice.*`/`voucher.*` events.
- **RF-codes:** RF-CLI-001/002/003/004, RF-PAY-001/002/003/004.
- **Deliverables:** customer ficha + trigram search + normalization (preview == persisted); turuc cache-first lookup (non-blocking); payment state + cash change; **official Bancard API** QR + HMAC webhook; factura flag (RUC ⇒ factura); receipt composer (configurable IVA divisor) + voucher print.
- **DoD:** payment status flips only via webhook or manual (never a factura proxy); RUC absence never blocks an order; receipts reprint idempotently.

### M6 — Reports + config + integrations (WhatsApp / Bancard / ETA)
- **Contract:** `reports.contract.ts`, `config.contract.ts`, `whatsapp.contract.ts`; `report.*`/`config.*`/`bot.*`/`notice.*` events.
- **RF-codes:** RF-REP-001/002, RF-CFG-001/002/003/004, RF-WA-001/002/003/004.
- **Deliverables:** daily-sales + products-sold (live invalidation nudge); environment/theme/printers/pipeline config; atomic day-close (archive→clear→reset); WhatsApp bot lifecycle + parse + dispatch + customer notices (offline-queue + flush, `!!<id>` bug fixed, WhatsApp→SMS port).
- **DoD:** rebranding via `/config/theme` recolors all surfaces without a rebuild; day-close is atomic and idempotent; bot-offline messages flush on reconnect without loss.

---

## 12. First session — the exact commands to scaffold M0 today

```bash
# 0. Branch off main (never build on main directly)
cd /Users/arthur/dev/stallae/rafi
git switch -c m0-scaffold

# 1. Monorepo root
corepack enable && corepack prepare pnpm@9 --activate
pnpm init
printf 'packages:\n  - "apps/*"\n  - "packages/*"\n' > pnpm-workspace.yaml
pnpm add -Dw turbo typescript @types/node
# write turbo.json (contracts upstream: build dependsOn ["^build"]), root package.json scripts (up/down/reset/seed/test)

# 2. The contract package FIRST (single source of truth)
mkdir -p packages/contracts/src/{shared,modules,realtime} packages/contracts/scripts
pnpm -F @rafi/contracts add zod @ts-rest/core @ts-rest/open-api
#   author: shared/primitives.ts, realtime/envelope.ts + handshake.ts, rest.ts (empty router), scripts/gen-openapi.ts
pnpm -F @rafi/contracts build           # must compile before anything imports it

# 3. Shared web packages (tokens live here, once)
mkdir -p packages/ui/src/styles packages/{domain,theme,api-client,realtime}/src
#   write packages/ui/src/styles/globals.css  (the §8 OKLCH token file — the design system)
pnpm -F @rafi/api add @ts-rest/react-query    # the `tsr` client wrapper

# 4. NestJS server (implements the contract)
mkdir -p apps/server/src apps/server/prisma/migrations/0000_init_postgis apps/server/docker
pnpm -F @rafi/server add @nestjs/core @nestjs/common @nestjs/platform-express @ts-rest/nest \
  @prisma/client socket.io @socket.io/redis-adapter ioredis argon2 @rafi/contracts@workspace:*
pnpm -F @rafi/server add -D prisma ts-node @nestjs/cli
#   write prisma/schema.prisma (consolidated model), migrations/0000_init_postgis/migration.sql (CREATE EXTENSION + GiST),
#   prisma/seed.ts (admin + roles + 6-stage pipeline + divisible pair + combination row + 2 overlapping zones),
#   src/main.ts (RedisIoAdapter + GET /health), a minimal AppModule, docker/migrate-entrypoint.sh

# 5. Vite + React + shadcn web app (consumes the generated client)
pnpm create vite apps/web --template react-ts
pnpm -F @rafi/web add @ts-rest/react-query @tanstack/react-query @tanstack/react-router \
  socket.io-client @rafi/contracts@workspace:* @rafi/ui@workspace:* @rafi/api@workspace:*
pnpm -F @rafi/web add -D tailwindcss @tailwindcss/vite
#   main.tsx imports @rafi/ui/styles/globals.css; ThemeProvider → GET /config/theme; RealtimeProvider; surface route-groups

# 6. Infrastructure (one-command boot)
#   write docker-compose.yml, docker-compose.prod.yml, .env.example, Makefile,
#         apps/server/Dockerfile, apps/web/Dockerfile, apps/web/docker/nginx.conf, .github/workflows/{ci,contract}.yml
cp .env.example .env

# 7. BOOT — the acceptance test
docker compose up
#   → migrate runs (postgis→migrate→generate→contracts→seed) and exits 0
#   → api passes /health, web prints the Vite URL
#   → open http://localhost:5173 (web), http://localhost:3000/health (api)

# 8. Install the agent-skills workflow (already in .claude/) — verify it loads
ls .claude/skills && ls .claude/agents
#   then for the first feature: @planner on docs/especificaciones/01-pedidos/RF-PED-001-*.md,
#   then invoke rafi-spec-to-feature (it drives rafi-contract-first first).

git add -A && git commit -m "M0: monorepo scaffold, frozen contract skeleton, one-command compose boot"
```

---

## 13. Risks & open decisions

| Risk / decision | Assessment & mitigation |
|---|---|
| **Contract-tool lock-in (ts-rest)** | Low. The contract object emits OpenAPI 3.1, so an external/non-TS consumer can be served the spec without re-authoring; if a non-TS client ever appears, generate it from `openapi/rafi.openapi.json` with orval/openapi-typescript at that boundary only. |
| **PostGIS vs app-side point-in-polygon** | Resolved in favor of PostGIS (GiST index + deterministic `ORDER BY priority`). App-side would re-introduce the legacy "re-read JSON per call, no tiebreak" bug. Cost: PostGIS adds a hard infra dependency — already absorbed by the `postgis/postgis` image. |
| **Bancard automation fragility** | Resolved by using the **official Bancard API** (replaces Selenium/clipboard/screenshot). Residual risk: webhook reliability — mitigated by a repeatable `reconcile` job that re-queries PENDING QRs. |
| **WhatsApp ToS / unofficial transport** | Open. The bot is modeled as a `DELIVERY`-authorized transport behind a `NotificationChannel` port with a WhatsApp→SMS fallback, so a ToS/bot-availability change degrades to SMS without code changes. Revisit if an official WhatsApp Business API becomes viable. |
| **Multi-tenant** | Aspirational, out of scope for M0–M6. The configurable palette/pipeline/roles/categories design is tenant-friendly, but no tenant scoping is built; introducing it later means adding a tenant key to the relevant tables and the contract — a v2 surface, not a v1 retrofit. |
| **Password hashing upgrade path** | Handled: SHA-256 legacy hashes verified once then rehashed to Argon2id on first login; `passwordAlgo` column drives the migration; no default creds. |
| **SIFEN e-invoicing** | Deferred. `invoiceRequired` + structured `Receipt` + configurable IVA divisor lay the groundwork; full SIFEN integration is a post-M6 module that would add a `payments`/`config` contract surface and likely the `document-skills` plugin for PDF generation. |
| **`apps/server` vs `apps/api` naming in compose** | Flagged: the canonical server directory is `apps/server`; the infra section labels it `apps/api` in places. At scaffold time (§12 step 4) the directory is `apps/server` and all compose `dockerfile:` paths + `--filter @rafi/server` targets are aligned to it — reconcile any `apps/api` reference to `apps/server` when writing the files. |
| **Drizzle survey preference overruled** | Accepted trade-off. If the team later insists on Drizzle, only `migrate-entrypoint.sh` changes (swap `prisma migrate deploy`→`drizzle-kit migrate`, drop `prisma generate`); compose ordering, healthchecks, the one-shot gate, and idempotency are identical. |

---

This is the canonical rafi spin-up plan: **one frozen contract first**, a server and web both generated from and validated against it, a single `docker compose up` that boots the whole stack with a seeded admin and deterministic PostGIS zones, and a calm white-and-violet visual system that is configurable data, not hard-coded. Start with M0 (§12) today; freeze the Auth+Orders slice and prove conformance in M1; layer the remaining domains in M2–M6, each contract-first.