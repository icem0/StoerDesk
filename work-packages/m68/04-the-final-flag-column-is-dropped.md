# WP-M68-04: the column of the „final“ flag is dropped

format: ctx-256k
status: done
depends-on: WP-M68-03
phase: 68
milestone: m68
context-budget: 60k tokens
spec: specs/03-ticket-workflow.md §3.1
spec-lines: 20
changed-lines: 40

files-read:

- apps/api/src/db/schema.ts
- apps/api/src/db/seed/statuses.ts

files-write:

- apps/api/src/db/schema.ts
- apps/api/src/db/seed/statuses.ts
- apps/api/src/db/migrations/0103_drop_status_final_flag.sql
- apps/api/src/db/migrations/meta/_journal.json
- work-packages/m68/04-the-final-flag-column-is-dropped.md

interfaces:

- `ticket_statuses` without `is_terminal`

## Task

1. Migration `0103` drops `ticket_statuses.is_terminal`.
2. The schema and the seed of the statuses carry no flag.

## Non-goals

- A custom status that was marked final is open from now on; a ticket in it
  shows up in the open list again and can be moved to `CLOSED`.

## Acceptance

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run wp:check
npm run i18n:check
npx vitest run
```

## Handoff

Done. Phase 67 is complete.
