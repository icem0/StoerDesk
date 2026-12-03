# WP-M51-02: the object keeps its contacts (database, API)

format: ctx-256k
status: done
depends-on: WP-M51-01
phase: 51
milestone: m51
context-budget: 100k tokens
spec: docs/DECISIONS/0076-the-contacts-of-an-object.md
spec-lines: 60
changed-lines: 520

files-read:

- PLAN.md §3, §6, §17
- apps/api/src/db/seed-rbac.ts
- apps/api/src/jobs/privacy-retention.ts

files-write:

- packages/shared/src/schemas/contact.ts
- packages/shared/src/schemas/index.ts
- apps/api/src/db/schema.ts
- apps/api/src/db/migrations/0075_object_contacts.sql
- apps/api/src/db/migrations/meta/_journal.json
- apps/api/src/objects/contacts.ts
- apps/api/src/objects/**tests**/contacts.integration.spec.ts
- apps/api/src/index.ts

interfaces:

- table `object_contacts` (migration `0075`), guarded by `object.read` / `object.write`
- `GET/POST /api/v1/objects/:objectNo/contacts`, `GET /api/v1/object-contacts?search=`,
  `PATCH/DELETE /api/v1/object-contacts/:id`
- `upsertObjectContact(db, objectId, input, source)` for WP-M51-03

## Task

ADR-0076 §1, §5: table with dedupe and the CRUD routes.

Split: the page `/admin/contacts` is WP-M51-02b (the limit of ten source
files, `PLAN.md` §17).

## Non-goals

- No page (Follow-up WP: WP-M51-02b).

## Acceptance

```bash
npm run check
```

## Handoff

- No new permission key: the rights of the object guard the contacts (ADR-0076 §5).
- The privacy retention does not age contacts out; they live as long as the
  object or until the office deletes them.
