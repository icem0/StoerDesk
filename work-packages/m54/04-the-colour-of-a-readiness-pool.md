# WP-M54-04: the colour of a readiness pool

format: ctx-256k
status: done
depends-on: WP-M54-03
phase: 54
milestone: m54
context-budget: 60k tokens
spec: PLAN.md §14
spec-lines: 80
changed-lines: 450

files-read:

- PLAN.md §3, §14, §17
- apps/web/src/components/Shell.tsx
- apps/web/src/styles.css

files-write:

- apps/api/src/db/schema.ts
- apps/api/src/db/migrations/0083_pool_and_stage_colors.sql
- packages/shared/src/schemas/oncall.ts
- apps/api/src/oncall/pools.ts
- apps/web/src/admin/oncall-pool-create-page.tsx
- apps/web/src/features/oncall/readiness-calendar.tsx
- apps/web/src/admin/oncall-page.tsx
- apps/web/src/i18n/locales/de/oncall.json
- apps/web/src/i18n/locales/en/oncall.json

interfaces:

- `oncall_pools.color` (`#rrggbb`, nullable)

## Task

1. A pool carries an optional colour, set where the pool is set up.
2. The readiness calendar marks the shifts of a pool with its colour; the state keeps its dot and its word (status never by colour alone).

## Non-goals

- No change of the emergency notice (`PLAN.md` §2).
- No feature of another work package of phase 50.

## Acceptance

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run test:run
npm run i18n:check
npm run wp:check
```

## Handoff

- Verified: oncall and db API tests, web tests, `npm run check:static`. Migration `0083` adds the colour column of the stages as well; WP-M54-05 uses it.
