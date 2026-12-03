# WP-M53-12: the readiness calendar names the mobile number

format: ctx-256k
status: planned
depends-on: WP-M53-11
phase: 53
milestone: m53
context-budget: 50k tokens
spec: specs/04-oncall.md §4a.11.2
spec-lines: 30
changed-lines: 200

files-read:

- PLAN.md §17
- apps/api/src/oncall/routes.ts
- apps/web/src/features/oncall/readiness-calendar.tsx

files-write:

- packages/shared/src/schemas/oncall.ts
- apps/api/src/oncall/routes.ts
- apps/web/src/features/oncall/readiness-calendar.tsx
- apps/api/src/oncall/__tests__/shift-list-phone.integration.spec.ts
- apps/web/src/features/oncall/__tests__/readiness-calendar.test.tsx

interfaces:

- `GET /api/v1/oncall/shifts` — `technician.mobilePhone` with `oncall.read_names`

## Task

The office: „die Telefonnummer soll unter Bereitschaft im Kalender bei der
Bereitschaft des jeweiligen Benutzers angezeigt werden, damit die Kollegen sich
untereinander schnell erreichen.“

1. The shift list answers the mobile number of the technician only to a role
   with `oncall.read_names`, checked by the server.
2. The calendar cell names the number beside the technician as a `tel:` link.
3. Tests: with and without the right; the cell renders the link.

## Non-goals

- No number in the iCal feed or in a notification.

## Acceptance

```bash
npm run check
```

## Handoff

- Follow-up WP: none
