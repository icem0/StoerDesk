# WP-M46-07: the delete of a past shift is a right of its own

format: ctx-256k
status: done
depends-on: WP-M23-06
phase: 46
milestone: m46
context-budget: 40k tokens
spec: specs/04-oncall.md §4a.3; specs/01-rbac.md §3.3; ADR-0066
spec-lines: 60
changed-lines: 330

files-read:

- PLAN.md §5, §17
- specs/01-rbac.md
- docs/DECISIONS/0058-a-shift-that-has-not-started-is-released-by-the-admin.md
- apps/api/src/oncall/service.ts (`deleteShift`), apps/api/src/oncall/routes.ts
- apps/web/src/features/oncall/shift-admin-actions.tsx

files-write:

- packages/shared/src/permissions.ts
- apps/api/src/oncall/service.ts
- apps/api/src/oncall/routes.ts
- apps/web/src/features/oncall/shift-admin-actions.tsx
- apps/web/src/i18n/locales/de/oncall.json
- apps/web/src/i18n/locales/en/oncall.json
- the tests of the five modules above

interfaces:

- permission `oncall.delete_history` (admin only)
- `DELETE /api/v1/oncall/shifts/:id?history=true`
- `deleteShift(db, id, actor, { allowHistory })`

## Task

Out of band: the admin asked to delete old shifts even when the records are
destroyed, behind a second warning and a right of its own (ADR-0066).

1. Add the key to the catalog; the admin gets it from the default matrix.
2. `deleteShift` skips the locks of ADR-0047/0058 with `allowHistory`.
3. The route reads `?history=true` and answers `403 forbidden` without the key.
4. The shift dialog asks a second time for a past shift and names the loss.
5. Tests per layer.

## Non-goals

- No soft delete and no archive of the deleted records.

## Acceptance

```bash
npm run check
```

## Handoff

- Files changed: see `files-write`, plus ADR-0066, `specs/01-rbac.md`, bookkeeping
- Interfaces added: see above
- Verified: see the commit
- Follow-up WP: none
- Open question: none
