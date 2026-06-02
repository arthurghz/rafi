---
name: spec-traceability
description: >-
  Link rafi code back to the functional specs by enforcing RF-XXX-NNN / RN-YYY-N references
  in contracts, services, screens, tests, commits and PRs, and by checking that every
  acceptance criterion in a spec maps to a test. Use when implementing or reviewing a
  feature tied to an RF code, when the user says "trace this to the spec", "which RF does
  this implement", "add the RF reference", "check coverage of acceptance criteria", or when
  preparing a PR. Helps keep docs/especificaciones the source of truth.
metadata:
  author: rafi-team
  version: "1.0"
allowed-tools: Read Grep Glob Edit Bash(git:*) Bash(rg:*)
---

# spec-traceability

## Overview
Specs (`docs/especificaciones/`, `docs/referencia/`) are the source of truth. Code must be
traceable to them so a reviewer can verify behavior against the spec, not guess. RF codes
identify features; RN codes identify rules.

## Instructions
1. For the feature being built, identify its `RF-XXX-NNN` and the `RN-` rules it relies on
   (read the spec header `Depende de` + §5).
2. Ensure traceability comments exist at the meaningful seams:
   - contract schema/field (`// RF-PED-001`),
   - service method implementing a rule (`// RN-COMB-2: fallback to max(...)`),
   - screen file header, and each test (`describe('RF-DEL-001 ...')`).
3. **Acceptance-criteria coverage**: list the §9 checkboxes of the spec and confirm each has
   a corresponding test. Report any uncovered criterion.
4. Commit/PR: include the RF codes in the commit subject and PR body; in the PR, link the
   spec file path(s) and note any §11 legacy-divergence intentionally implemented.
5. As a check, `rg "RF-[A-Z]+-[0-9]+"` over the changed files and cross-reference against the
   spec set; flag code that mutates an entity from §6 but cites no RF.

## Edge cases
- A change touching multiple specs should cite all of them.
- Aspirational (💡) parts: mark them as not-yet-covered rather than faking a test.

## Examples
- PR for RF-PED-009 → service comment `// RN-9 priority orthogonal to estado`, test
  `it('RF-PED-009: toggling priority leaves estado/estado_cocina unchanged')`, PR body links
  `docs/especificaciones/01-pedidos/RF-PED-009-cambio-de-prioridad.md`.
