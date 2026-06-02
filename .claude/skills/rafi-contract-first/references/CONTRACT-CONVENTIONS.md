# rafi contract conventions (packages/contracts)

These are the authoring rules for the single-source-of-truth contract package. The
`rafi-contract-first` skill enforces the *process*; this file defines the *shape* rules.

## 1. Branded money — Guaraní
- All monetary fields use the branded integer type from `shared/money.ts`:
  ```ts
  export const Guarani = z.number().int().nonnegative().brand<"Guarani">();
  export type Guarani = z.infer<typeof Guarani>;
  ```
- Never `z.number()` for money, never decimals (Gs have no cents). A negative is only valid
  for explicit change/`vuelto`/adjustments — model those with a distinct schema, not by
  loosening `Guarani`. See the `guarani-money` skill for the runtime helpers.

## 2. Enums & state — no magic numbers
- `order-state.ts` exports the general state (`1|2|3` mapped to named members) and the
  prep-stage id type. Catalog `tipo` becomes a `Category` reference; ticket/highlight/count
  behaviors are **flags**, not integer comparisons (RN-CAT-1/2).
- Payment `method`/`status`, order `modality`, role names are configurable enums declared
  once and reused. Do not inline string literals at call sites.

## 3. Request vs response are distinct schemas
- Server-resolved values are **response-only**: order `total`, item `price`, delivery cost,
  `demora`, `invoiceRequired` (derived from RUC), per-stage timestamps. The request schema
  must not contain them — the legacy bug was trusting client-sent totals.
- Name them `CreateOrderRequest` / `OrderResponse`, `DeliveryQuoteRequest` /
  `DeliveryQuoteResponse`, etc.

## 4. Realtime event envelope
- Events live in `events/` and share a versioned envelope:
  ```ts
  export const EventEnvelope = <T extends z.ZodTypeAny>(type: string, payload: T) =>
    z.object({ v: z.literal(1), type: z.literal(type), payload });
  ```
- Every event payload carries enough to **resync** (events are not trusted as deltas; full
  reconciliation on reconnect — RF-PED-007). The gateway validates token+role *before*
  applying and *before* broadcasting. The `realtime-event` skill wires gateway+client; the
  payload schema is authored here.

## 5. Traceability comments
- Every non-obvious field/schema gets a `// RF-XXX-NNN` / `// RN-YYY-N` comment so code maps
  back to a spec. The `spec-traceability` skill verifies these links exist.

## 6. Never hand-edit generated outputs
- `openapi/openapi.json`, `asyncapi/asyncapi.yaml`, and the generated client are derived
  from the Zod sources. Fix the source and regenerate; reviewers reject hand edits to
  generated files.
