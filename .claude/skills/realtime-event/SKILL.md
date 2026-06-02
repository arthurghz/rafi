---
name: realtime-event
description: >-
  Add or change a rafi realtime business event end to end — event payload schema in
  packages/contracts (AsyncAPI), NestJS WebSocket gateway handler, and the web client
  subscription/emit — keeping the versioned envelope, per-event token+role validation, and
  full-state reconciliation on reconnect. Use when adding/changing a WebSocket event (e.g.
  new_p, change_kitchen, change_priority, delivery_p, state_change), when the user says
  "add a realtime event", "wire the socket", "broadcast on order change", or any live-sync
  behavior (RF-PED-007). The payload schema starts in the contract (rafi-contract-first).
metadata:
  author: rafi-team
  version: "1.0"
allowed-tools: Read Grep Glob Edit Write Bash(pnpm:*)
---

# realtime-event

## Overview
Wire a single business event across the three layers. Events are the live backbone; all
surfaces are projections of one source of truth synced over WebSocket. The legacy
broadcast-to-all-then-filter-on-client model is replaced by per-station/role routing and
**server-side validation before apply and before broadcast**.

## Instructions
1. **Contract first:** declare/modify the event payload in `packages/contracts/src/events/`
   using the shared `EventEnvelope` (versioned `{v,type,payload}`), regenerate AsyncAPI +
   client types (`rafi-contract-first`). Payload must carry enough to reconcile, not just a
   delta.
2. **Gateway** (`apps/server`): add the handler in the WebSocket gateway. Order of
   operations is mandatory:
   - validate the envelope against the contract schema;
   - validate **token + role** for this event (reject otherwise) — *before* applying;
   - apply via the domain service (state guards, money recompute, idempotent on destination);
   - **validate authorization again before broadcasting**, and route to the subscribed
     stations/roles only.
3. **Client** (`apps/web`): subscribe with the typed event; update local state from the
   payload. On (re)connect, trigger a full-state resync (`get_all`-style) and reconcile —
   do not trust the last seen event.
4. Make the handler **idempotent**: replays/concurrent emits converge to one consistent
   state (fixes legacy double-execution and phantom-batch bugs).
5. Add RF/RN comments; if this fixes a known legacy bug (e.g. `change_priority` always
   writing 1, `add_to_cluster` wrong response type), note it.

## Edge cases
- Token expiry mid-session → transparent server refresh, operation still executes (RN-SES).
- Batch events (`state_change` over many orders) → define atomicity or per-order reporting;
  don't leave a half-applied batch silent.

## Examples
- "Add `vino_a_buscar` event (RF-PED-008)" → contract event payload `{orderId, by}` →
  gateway marks came-to-pickup + **broadcasts** (legacy forgot to broadcast) → boards
  update live; cleared at day-close.
