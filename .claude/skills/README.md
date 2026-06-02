# rafi agent-skills layer

Custom [Agent Skills](https://github.com/anthropics/skills) + agents + a guard hook that
encode how rafi is built, inspired by anthropics/skills and the ECC operator plugin.
Each skill is a folder with a `SKILL.md` (name + description frontmatter + instructions).

## Skills

| Skill | Use when |
|-------|----------|
| [`rafi-contract-first`](./rafi-contract-first/SKILL.md) | Adding/changing any API endpoint or realtime event — edit `packages/contracts` first. **Entry point for any server↔web change.** |
| [`rafi-spec-to-feature`](./rafi-spec-to-feature/SKILL.md) | Implementing an `RF-<MODULE>-<NNN>` spec end-to-end (contract → server → web → PR). |
| [`nest-module-generator`](./nest-module-generator/SKILL.md) | Scaffolding a new NestJS module under `apps/server/src/<module>/` bound to the contract. |
| [`shadcn-screen`](./shadcn-screen/SKILL.md) | Scaffolding a typed React screen wired to the client + realtime, using the theme tokens. |
| [`realtime-event`](./realtime-event/SKILL.md) | Adding a WebSocket business event across contract → gateway → client. |
| [`prisma-postgis-migration`](./prisma-postgis-migration/SKILL.md) | Adding a Prisma model/migration, including PostGIS geometry. |
| [`guarani-money`](./guarani-money/SKILL.md) | Any money handling — integer Guaraníes, never floats/decimals. |
| [`spec-traceability`](./spec-traceability/SKILL.md) | Linking code back to its `RF-`/`RN-` spec codes. |

## Agents

- [`planner`](../agents/planner.md) — turns an RF spec into an implementation plan.
- [`code-reviewer`](../agents/code-reviewer.md) — reviews a diff for correctness/contract drift.

## Hook

- [`config-protection.sh`](../hooks/config-protection.sh) (PreToolUse) — refuses edits to
  linter/build config and to generated contract artifacts, so agents fix code, not rules.

## Contract tooling note

The M1 slice implements the contract with **ts-rest + Zod** (the tool chosen in `PLAN.md` §3),
so the concrete layout is `packages/contracts/src/modules/<module>.contract.ts` +
`src/rest.ts` (the typed client is the ts-rest contract object itself — no codegen step).
The skills above describe the same contract-first discipline; follow the live package layout
when a skill's example path differs.

## Recommended external plugins

```
/plugin marketplace add anthropics/skills
/plugin install document-skills@anthropic-agent-skills
# Optional, evaluate first: /plugin marketplace add affaan-m/ecc
```
