# WP-M50-03: nothing escapes the log

format: ctx-256k
status: done
depends-on: WP-M50-02
phase: 50
milestone: m50
context-budget: 60k tokens
spec: specs/01-rbac.md §3.5
spec-lines: 30
changed-lines: 780

files-read:

- PLAN.md §3, §6, §17, §18
- apps/api/src/index.ts
- apps/api/src/settings/deadlines.ts
- apps/web/src/admin/api-keys-page.tsx
- apps/web/src/settings/settings-page.tsx

files-write:

- apps/api/src/db/migrations/0074_app_log_every_table.sql
- apps/api/src/logging/routes.ts
- apps/api/src/logging/plugin.ts
- apps/api/src/index.ts
- packages/shared/src/schemas/log.ts
- apps/web/src/lib/client-log.ts
- apps/web/src/main.tsx
- apps/web/src/components/route-error-page.tsx

interfaces:

- `POST /api/v1/client-logs`

## Task

1. Migration `0074`: the row-change trigger on every table, changed columns.
2. `POST /api/v1/client-logs` and the browser reporter (errors, rejections,
   failed routes, navigation).
3. `system.started`, `system.stopping` and the crash entries.
4. Tests: every table has a trigger, changed columns, the client route.

## Non-goals

- No export of the log.
- No column values in a data entry.

## Acceptance

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run test:run
npm run i18n:check
npm run wp:check
```

## Handoff

- The `data` entries carry no actor; the request entry of the same moment names the user.
