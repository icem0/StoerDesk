# WP-M67-03: the status administration shows and sends no „final“ flag

format: ctx-256k
status: done
depends-on: WP-M67-02
phase: 67
milestone: m67
context-budget: 60k tokens
spec: specs/07-escalation.md §7.9
spec-lines: 20
changed-lines: 120

files-read:

- apps/web/src/admin/status-form.tsx
- apps/web/src/admin/status-page.tsx
- apps/api/src/tickets/status-service.ts

files-write:

- packages/shared/src/schemas/ticket.ts
- packages/shared/src/schemas/notification.ts
- apps/api/src/tickets/status-service.ts
- apps/api/src/tickets/escalation.ts
- apps/web/src/admin/status-form.tsx
- apps/web/src/admin/status-page.tsx
- apps/web/src/i18n/locales/de/settings.json
- apps/web/src/i18n/locales/en/settings.json
- apps/api/src/tickets/__tests__/status-management.integration.spec.ts
- apps/web/src/admin/__tests__/status-page.test.tsx
- apps/web/src/admin/__tests__/status-create-page.test.tsx
- apps/web/src/components/__tests__/status-badge.test.tsx
- work-packages/m67/03-the-status-form-has-no-final-flag.md

interfaces:

- `ticketStatus{Create,Update}RequestSchema`, `ticketStatusResponseSchema`, `ticketStatusDisplaySchema` without `isTerminal`

## Task

1. The status form loses the checkbox „Final“, the table its column; the
   texts `terminalYes`, `terminalNo`, `table.terminal`, `fields.isTerminal` go.
2. The hint of the page says that statuses are defined only here, that the
   workflow refers to them and that a ticket is finished with `CLOSED` or
   `CANCELLED`.
3. The contract of the status routes and of `GET /api/v1/statuses` carries no
   `isTerminal`; an older client that still sends it is not refused (the key is
   stripped).

## Non-goals

- No protection of `CLOSED`/`CANCELLED` against deletion beyond the rules that
  exist (a status a ticket carries is never deleted, the seed restores a missing
  default status).

## Acceptance

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run wp:check
npm run i18n:check
npx vitest run
```

## Handoff

Done. The form and the table show name, colour, position and the active switch.
