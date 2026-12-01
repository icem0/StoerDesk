# WP-M46-13: the admin deletes the past of the readiness with a right of its own

format: ctx-256k
status: done
depends-on: none
phase: 46
milestone: m46
context-budget: 45k tokens
spec: specs/04-oncall.md §4a.3; specs/01-rbac.md §3.3, §3.4
spec-lines: 40
changed-lines: 520

files-read:

- PLAN.md §3, §3.1, §17, §18
- docs/DECISIONS/0047-a-shift-that-was-never-confirmed-can-be-deleted.md
- docs/DECISIONS/0058-a-shift-that-has-not-started-is-released-by-the-admin.md
- apps/api/src/auth/requirePermission.ts (`loadEffectivePermissions`)
- apps/web/src/features/oncall/shift-detail-dialog.tsx (the host of the actions)

files-write:

- packages/shared/src/permissions.ts
- packages/shared/src/__tests__/permissions.test.ts
- apps/api/src/oncall/service.ts
- apps/api/src/oncall/routes.ts
- apps/api/src/oncall/__tests__/service.integration.spec.ts
- apps/api/src/oncall/__tests__/release-notifications.integration.spec.ts
- apps/web/src/features/oncall/shift-admin-actions.tsx
- apps/web/src/features/oncall/__tests__/shift-admin-actions.test.tsx
- apps/web/src/i18n/locales/de/oncall.json
- apps/web/src/i18n/locales/en/oncall.json
- docs/DECISIONS/0066-the-past-of-the-readiness-is-deleted-with-a-right-of-its-own.md
- specs/04-oncall.md
- specs/01-rbac.md

interfaces:

- permission key `oncall.delete_past` (`PERMISSIONS.oncall.deletePast`)
- `DELETE /api/v1/oncall/shifts/:id?past=true`
- `deleteShift(database, shiftId, actorUserId, { past })`

## Task

The admin wants to delete shifts of the past. Today the dialog of a shift asks
„Endgültig löschen", the server answers the lock of ADR-0047/ADR-0058 („die
Schicht hat schon begonnen und bleibt im Verlauf") and the delete ends there.

1. A new key `oncall.delete_past` in the permission catalog — no default role
   except `admin` (through the catalog); the administration grants it to a
   role or a colleague (ADR-0066). No hard-coded role check.
2. `DELETE /api/v1/oncall/shifts/:id?past=true`: with the key a locked shift
   that started is deleted; without the key `403 forbidden`; without
   `past=true` the lock answers `409` as before; any other value of `past`
   answers `400 invalid_request`.
3. A shift of the past is deleted without `oncall.released`; the event
   `shift_deleted` carries `past: true`; the API log names the actor.
4. The dialog of the shift: with the key the delete button of a locked shift
   is open; after the confirmation and the lock of the server it shows the
   warning of the past („Trotzdem fortfahren"), then the last warning
   („Vergangene Schicht endgültig löschen"). „Abbrechen" ends every step.

## Non-goals

- The delete button of the weekly plan (`planning-section.tsx`, WP-M46-11)
  stays locked for the past.
- No soft delete and no audit table.

## Acceptance

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run test:run
npm run i18n:check
npm run wp:check
```

## Handoff

- Files changed: see `files-write`
- Interfaces added: see `interfaces`
- Verified: catalog test, service tests (lock without `past`, `403` without the
  key, delete with the key), route test (`409`, `400`, `204`, no release),
  dialog tests (no third step without the key, three steps with the key,
  cancel at the last warning)
- Follow-up WP: none
- Open question (if any): should the weekly plan offer the delete of the past
  as well, once WP-M46-11 brings its confirmation dialog?
