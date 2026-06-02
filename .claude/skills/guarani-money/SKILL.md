---
name: guarani-money
description: >-
  Enforce rafi's money rules everywhere money is represented, computed, stored, or
  formatted: Guaraní is an integer with NO decimals, recomputed server-side, branded in the
  contract, stored as Int in Prisma, and formatted with thousands separators. Use whenever
  code touches a price, total, tariff, change/vuelto, payment amount, or combination/modifier
  pricing; when the user says "money", "price", "total", "Guaraní/Gs", "format currency",
  "rounding", or you see a float/decimal used for money. Trigger on any pricing logic.
metadata:
  author: rafi-team
  version: "1.0"
allowed-tools: Read Grep Glob Edit Write
---

# guarani-money

## Overview
Money in rafi is **Guaraníes (Gs), integer, no cents, ever**. Floats and decimals for money
are bugs. Money is always recomputed on the server (the legacy trusted client totals — do
not repeat). Pricing is centralized in one domain service (legacy duplicated and disagreed
between APP and SYS on the combination fallback — a real bug).

## Instructions
1. **Type**: in the contract, money is the branded `Guarani` integer
   (`z.number().int().nonnegative().brand<"Guarani">()`). In Prisma it is `Int`. In TS, never
   a bare `number` at boundaries — convert through the brand.
2. **No decimals / no float math**: all arithmetic on integers. If a computation could yield
   a fraction (it shouldn't for Gs), round with an explicit, documented rule — but Gs
   pricing is defined to avoid this.
3. **Server is authoritative**: order `total` = sum of resolved item prices (+ delivery
   cost), computed server-side; reject/ignore any client-sent total.
4. **Pricing service (single source)**: resolve item price via:
   - variant price replaces base;
   - divisible item → combination matrix `(major,minor)→output`, **not a sum**; fallback to
     `max(fraction prices)` when not tabulated; equal fractions ⇒ that price (RN-COMB-*);
   - modifiers: whole-product uses `precio`, fraction-scope uses `precio_mitad` (generalized
     to per-portion for N fractions); modifier amounts **add** to the resolved price.
   One function, one place — do not inline pricing at call sites.
5. **Formatting**: one formatter, integer Gs with thousands separators (e.g. `120.000`),
   currency label per config, never decimals. Use it in every UI/print/ticket path.

## Edge cases
- Change/`vuelto` and adjustments may be modeled as deltas but still integer Gs.
- Price-0 modifiers are valid (annotation only).
- A base-price change must not silently break the combination matrix — key the matrix by
  product/fraction, not by amount (legacy keyed by amount → fragile).

## Examples
- Item = half product-A (60.000) + half product-B (65.000), matrix `(A,B)=63.000` → price is
  63.000, **not** 125.000 and **not** 62.500.
