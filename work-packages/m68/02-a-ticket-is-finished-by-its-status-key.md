# WP-M68-02: a ticket is finished by its status key, not by a flag of the status

format: ctx-256k
status: done
depends-on: WP-M68-01
phase: 68
milestone: m68
context-budget: 60k tokens
spec: specs/03-ticket-workflow.md §3.1
spec-lines: 20
changed-lines: 160

files-read:

- specs/03-ticket-workflow.md §3.1
- specs/10-notifications.md §10.16
- apps/api/src/tickets/status-service.ts
- apps/api/src/tickets/list.ts
- apps/api/src/notifications/items.ts

files-write:

- apps/api/src/tickets/status-service.ts
- apps/api/src/customers/routes.ts
- apps/api/src/notifications/items.ts
- apps/api/src/tickets/detail.ts
- apps/api/src/tickets/duplicates.ts
- apps/api/src/tickets/list.ts
- apps/api/src/tickets/object-ticket.ts
- apps/api/src/tickets/pauses.ts
- apps/api/src/tickets/report.ts
- apps/api/src/tickets/__tests__/list.integration.spec.ts
- apps/api/src/tickets/__tests__/duplicates.integration.spec.ts
- apps/api/src/tickets/__tests__/object-ticket.integration.spec.ts
- apps/api/src/dashboard/__tests__/dashboardService.integration.spec.ts
- apps/api/src/notifications/__tests__/items-subject.integration.spec.ts
- work-packages/m68/02-a-ticket-is-finished-by-its-status-key.md

interfaces:

- `CLOSED_TICKET_STATUSES`, `isClosedTicketStatus(status)`, `openStatusCondition(column)`,
  `closedStatusCondition(column)` (`apps/api/src/tickets/status-service.ts`); `readFinalStatusKeys` and `finalStatusCondition` are gone

## Task

The owner (2026-12-16): a status that carries the property „closes the ticket“
is wrong — the system asks which status a ticket has and treats it by that.

1. The status service of the API names the statuses with which a ticket is finished:
   `CLOSED` and `CANCELLED`. Every other status, also one the office created,
   is open.
2. Every check that read `is_terminal` asks the key instead: the list filters
   open/closed/overdue and their order, the dashboard, the statistics, the
   customer portal, the QR landing page and the duplicate hint, the pauses, the
   escalation scan and the inbox („done“ tasks).
3. Tests: a status of the office (`DONE`, `ON_HOLD`) stays open; `CLOSED` and
   `CANCELLED` are finished.

## Non-goals

- The API fields `statusFinal` (detail), `terminal` (inbox) and `open` (portal)
  keep their names: they describe the ticket, not a property of the status.

## Acceptance

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run wp:check
npm run i18n:check
npx vitest run
```

## Handoff

Done. Only the API decides whether a ticket is finished; the web reads the
`statusFinal`/`terminal`/`open` fields of the answers and needs no list.
