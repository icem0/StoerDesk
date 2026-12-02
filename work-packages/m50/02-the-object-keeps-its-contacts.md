# WP-M50-02: the object keeps its contacts (database, API, admin UI)

format: ctx-256k
status: planned
depends-on: WP-M50-01
phase: 50
milestone: m50
context-budget: 100k tokens
spec: docs/DECISIONS/0073-the-contacts-of-an-object.md
spec-lines: 60
changed-lines: 780

files-read:

- PLAN.md §3, §6, §17
- apps/api/src/db/seed-rbac.ts
- apps/api/src/jobs/privacy-retention.ts

files-write:

- packages/shared/src/permissions.ts
- packages/shared/src/schemas/contact.ts
- packages/shared/src/schemas/index.ts
- apps/api/src/db/schema.ts
- apps/api/src/db/migrations/0073_object_contacts.sql
- apps/api/src/db/migrations/meta/\_journal.json
- apps/api/src/objects/contacts.ts
- apps/web/src/features/admin/contacts-page.tsx
- apps/web/src/i18n/locales/de/admin.json
- apps/web/src/i18n/locales/en/admin.json

interfaces:

- table `object_contacts`, permission `contacts.manage`
- `GET/POST /api/v1/objects/:id/contacts`, `PATCH/DELETE /api/v1/contacts/:id`
- page `/admin/contacts`

## Task

ADR-0073 §1, §5: table with dedupe, CRUD routes behind `contacts.manage`,
admin page to list per object, edit and delete; the privacy retention covers
the table.

## Non-goals

- Nothing outside ADR-0073 for this step.

## Acceptance

```bash
npm run check
```

## Handoff

- Open.
