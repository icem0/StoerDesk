# WP-M66-01: the display of the statuses for every page

format: ctx-256k
status: done
depends-on: WP-M14-37
phase: 66
milestone: m66
context-budget: 40k tokens
spec: specs/07-escalation.md §7.13
spec-lines: 10
changed-lines: 200

files-read:

- PLAN.md §16, §17
- specs/07-escalation.md §7.1, §7.13
- apps/api/src/tickets/status-routes.ts
- apps/api/src/tickets/status-service.ts
- apps/api/src/db/seed/statuses.ts

files-write:

- packages/shared/src/schemas/ticket.ts
- apps/api/src/tickets/status-routes.ts
- apps/api/src/tickets/status-service.ts
- apps/api/src/tickets/__tests__/status-management.integration.spec.ts
- apps/api/src/db/seed/statuses.ts
- apps/api/src/db/schema.ts
- apps/api/src/db/migrations/0099_status_badge_colors.sql
- apps/api/src/db/migrations/meta/_journal.json
- work-packages/m66/01-status-display-api.md

interfaces:

- `GET /api/v1/statuses` (no session: key, names, colour, position, flags)
- `ticketStatusDisplaySchema`, `ticketStatusDisplayListResponseSchema`

## Task

The owner found the colour of a workflow stage superfluous and wants the
statuses administered instead: a fixed keyword, a name per language and a
selectable colour, shown the same way on every page. The status administration
(`/admin/statuses`, WP-M14-37) holds names and a colour, but only behind
`settings.read`, so no ordinary page can read it.

1. `GET /api/v1/statuses` answers key, names, colour, position and flags of
   every status without a session — a name and a colour are no secret, and the
   public pages show the status too. The shared contract carries its schema.
2. The seed colours become the colours the badges showed so far (the 300
   shades of the fixed badge table), and migration `0099` gives every status
   that still carries its first seed colour that colour; a chosen colour stays.
3. Test: the anonymous answer and its shape.

## Non-goals

- No new languages beyond `de` and `en`.
- No change of the status keys and of the workflow events.

## Acceptance

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run wp:check
npm run i18n:check
npx vitest run
```

Expected result: all green.

## Handoff

- Files changed: `GET /api/v1/statuses`, its schema, the seed colours and migration `0099`.
- Verified: the shared, web and API tests (with a database).
- Follow-up WP: none.
