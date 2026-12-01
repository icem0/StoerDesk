# WP-M49-02: the log records everything

format: ctx-256k
status: done
depends-on: WP-M49-01
phase: 49
milestone: m49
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

- apps/api/src/logging/capture.ts
- apps/api/src/logging/plugin.ts
- apps/api/src/logging/service.ts
- apps/api/src/logging/routes.ts
- apps/api/src/index.ts
- apps/api/src/auth/routes.ts
- apps/api/src/db/migrations/0072_app_log_triggers.sql
- apps/web/src/admin/logs-page.tsx

interfaces:

- `GET /api/v1/admin/logs/sources`

## Task

1. The Pino capture stream: every line of the application and the jobs reaches
   the table under the recorded level; the console follows the same level.
2. `auth.login`, `auth.login_failed` and `auth.logout` events.
3. Migration `0072`: triggers for ticket events, on-call events and row changes
   of the configuration tables (table, operation, id only).
4. `GET /api/v1/admin/logs/sources` and the source filter as a select.
5. Tests: capture unit test, integration for auth and data entries.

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
