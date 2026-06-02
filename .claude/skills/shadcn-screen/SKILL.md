---
name: shadcn-screen
description: >-
  Scaffold a typed React screen in apps/web wired to the generated rafi client and realtime
  events, using shadcn/ui components and the project's design-system tokens (no hardcoded
  colors/spacing). Use when adding a page/screen/view to the web app, when the user says
  "build the kitchen board screen", "add a POS order form", "create a shadcn screen", or
  needs UI for a feature. Consumes types from @rafi/contracts — never re-declares response
  shapes by hand.
metadata:
  author: rafi-team
  version: "1.0"
allowed-tools: Read Grep Glob Edit Write Bash(pnpm:*) Bash(npx:*)
---

# shadcn-screen

## Overview
Build a screen that is a thin, typed projection of server state. All data shapes come from
the generated client / `@rafi/contracts`; all visuals come from shadcn components styled
with design-system tokens, so a contract change breaks the build (good) and a theme change
is centralized (RF-CFG-002).

## Instructions
1. Confirm the generated client is current (run `rafi-contract-first` Phase 2 if the
   contract changed). Import request/response types from `@rafi/contracts` — do not retype.
2. Create `apps/web/src/screens/<feature>/` with the page component + any subcomponents.
   Use existing shadcn primitives (`Button`, `Card`, `Table`, `Dialog`, `Form` + `zod`
   resolver from the **same** contract schema for client-side form validation).
3. Tokens only: use the theme tokens / Tailwind config tokens for color, spacing, radius —
   no hex literals. Modality color and priority highlight (≥2) come from token-mapped
   variants, not inline styles (mirrors KIT board: color by modality, highlight by priority).
4. Data: read via the generated client (queries/mutations). For live screens (kitchen board,
   delivery, POS), subscribe to the typed realtime events (`realtime-event`) and **reconcile
   full state on reconnect** — never assume the last event was delivered (RF-PED-007).
5. Money: render with the `guarani-money` formatter (integer Gs, thousands separator, no
   decimals). Never format money ad hoc.
6. Authorization is UX-only here: hide/disable per role, but the server is the real barrier.
7. Add RF traceability comment at the top of the screen file.

## Edge cases
- Read-only boards (kitchen) must not expose mutation controls outside the station's role.
- Configurable capacity (legacy fixed 6×3 grid) — drive grid size from config, not constants.

## Examples
- "Kitchen board screen (RF-COC-001)" → station-filtered grid, color-by-modality tokens,
  priority highlight, combined notes, stage-advance action calling the typed `advance`
  mutation, sound alert on new order via realtime event.
