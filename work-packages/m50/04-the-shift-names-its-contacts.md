# WP-M50-04: the shift names its contacts

format: ctx-256k
status: planned
depends-on: WP-M50-03
phase: 50
milestone: m50
context-budget: 80k tokens
spec: specs/04-oncall.md §4a.11.2
spec-lines: 60
changed-lines: 380

files-read:

- PLAN.md §3, §17
- apps/api/src/oncall/routes.ts
- apps/web/src/features/oncall/shift-detail-dialog.tsx

files-write:

- packages/shared/src/schemas/oncall.ts
- apps/api/src/oncall/contacts.ts
- apps/api/src/oncall/routes.ts
- apps/web/src/features/oncall/shift-contacts.tsx
- apps/web/src/features/oncall/shift-detail-dialog.tsx
- apps/web/src/i18n/locales/de/oncall.json
- apps/web/src/i18n/locales/en/oncall.json
- apps/api/src/oncall/__tests__/contacts.integration.spec.ts
- apps/web/src/features/oncall/__tests__/shift-contacts.test.tsx

interfaces:

- `GET /api/v1/oncall/shifts/:id/contacts` (`oncall.read` + `oncall.read_names`)

## Task

1. `readShiftContacts`: the technician and the overlapping shifts of the other
   pools with name and mobile number.
2. The route with both rights checked on the server.
3. The block „Kontakte“ in the dialog of a shift with `tel:` links.
4. Tests: overlap, no right → 403, the block renders the numbers.

## Non-goals

- No contact in a notification.

## Acceptance

```bash
npm run check
```

## Handoff

- Follow-up WP: none
