# WP-M50-05: the colour of a workflow stage

format: ctx-256k
status: planned
depends-on: WP-M50-04
phase: 50
milestone: m50
context-budget: 60k tokens
spec: PLAN.md §14
spec-lines: 80
changed-lines: 400

files-read:

- PLAN.md §3, §14, §17
- apps/web/src/components/Shell.tsx
- apps/web/src/styles.css

files-write:

- apps/api/src/db/schema.ts
- packages/shared/src/schemas/escalation.ts
- apps/api/src/escalation/stages.ts
- apps/web/src/admin/escalation-stage-create-page.tsx

interfaces:

- `escalation_stages.color` (`#rrggbb`, nullable)

## Task

1. A workflow stage carries an optional colour, set in the editor of the stage.
2. Every place that names a stage shows its colour as a marker beside the name.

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

- Open.
