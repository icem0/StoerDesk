# WP-M50-01: the audit log of the installation

format: ctx-256k
status: done
depends-on: WP-M1-08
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

- packages/shared/src/permissions.ts
- packages/shared/src/schemas/log.ts
- apps/api/src/db/schema.ts
- apps/api/src/db/migrations/0072_app_logs.sql
- apps/api/src/logging/service.ts
- apps/api/src/logging/plugin.ts
- apps/api/src/logging/routes.ts
- apps/web/src/admin/logs-page.tsx
- apps/web/src/settings/settings-page.tsx
- apps/web/src/i18n/locales/de/settings.json

interfaces:

- `GET /api/v1/admin/logs?level=&onlyLevel=&from=&to=&actorId=&method=&statusClass=&source=&code=&q=&limit=&before=`
- `GET|PUT /api/v1/admin/logs/settings`
- `/admin/logs`

## Task

ADR-0075 from the database to the page:

1. Table `app_logs` and migration `0072`.
2. The recorder hook, the four levels, the retention cleanup.
3. `log.read` and `log.write` for the admin role; the four routes.
4. The page with the filters, the level selector and a copy button per entry,
   and its own entry „Protokoll" in the settings menu.
5. Tests: unit (levels), integration (rights, filters, level), page.

## Non-goals

- No log of jobs or escalation firings (a later `source`).
- No export of the log.

## Acceptance

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run test:run
npm run i18n:check
npm run wp:check
```

## Handoff

- Domain events beyond one request can join as further `source` values.
