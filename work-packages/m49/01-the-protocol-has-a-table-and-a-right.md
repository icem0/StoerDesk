# WP-M49-01: the protocol has a table and a right (contract, database)

format: ctx-256k
status: done
depends-on: none
phase: 49
milestone: m49
context-budget: 40k tokens
spec: specs/14-nfr.md §15.7
spec-lines: 40
changed-lines: 170

files-read:

- PLAN.md §3, §6, §17
- docs/DECISIONS/0070-the-protocol-of-the-instance.md
- apps/api/src/db/migrations/0024_ticket_purges_append_only.sql
- apps/api/src/db/seed-rbac.ts

files-write:

- packages/shared/src/permissions.ts
- packages/shared/src/schemas/audit.ts
- packages/shared/src/schemas/index.ts
- apps/api/src/db/schema.ts
- apps/api/src/db/migrations/0071_audit_events.sql
- apps/api/src/db/migrations/meta/_journal.json

interfaces:

- `audit_events` (append-only, `DELETE` only after 365 days)
- permission `audit.read` (admin by the seed)
- `AUDIT_SOURCES`, `auditEntrySchema`, `auditQuerySchema`, `auditListResponseSchema`

## Task

The contract and the table of the protocol (ADR-0070).

1. Migration `0071`: `audit_events` with time, area, action, actor (kind, id
   without a foreign key, label), IP, method, route, target, status, outcome,
   changes and details; indexes on the time and on actor + time; a trigger
   that rejects every `UPDATE` and lets a `DELETE` pass only for a row older
   than 365 days.
2. `audit.read` joins the catalog; `seedRbac` grants it to the admin role on
   the next start.
3. The shared schemas of the read: the entry, the query, the answer.

## Non-goals

- No recorder and no route (WP-M49-02), no page (WP-M49-03).

## Acceptance

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run test:run
npm run wp:check
```

## Handoff

- The permission tests count `PERMISSION_KEYS`; the new key raises the count
  of the admin role by one.
