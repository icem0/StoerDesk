# WP-M59-01: ticket comments mention colleagues with @ (API)

format: ctx-256k
status: done
depends-on: WP-M58-04
phase: 59
milestone: m59
context-budget: 70k tokens
spec: docs/DECISIONS/0085-ticket-comments-mention-colleagues.md
spec-lines: 50
changed-lines: 420

files-read:

- PLAN.md §3, §6, §17
- apps/api/src/oncall/comments.ts
- apps/api/src/tickets/internal.ts

files-write:

- apps/api/src/db/schema.ts
- apps/api/src/db/migrations/0093_ticket_mentions.sql
- apps/api/src/db/migrations/meta/_journal.json
- packages/shared/src/schemas/notification.ts
- packages/shared/src/i18n/server.de.json
- packages/shared/src/i18n/server.en.json
- apps/api/src/notifications/outbox.ts
- apps/api/src/tickets/mentions.ts
- apps/api/src/tickets/internal-actions.ts
- apps/api/src/tickets/internal.ts
- apps/api/src/tickets/__tests__/ticket-mentions.integration.spec.ts

interfaces:

- `GET /api/v1/tickets/mentionable`
- `mentions` (uuid list, max 20) in the body of `POST /api/v1/tickets/:ticketNo/comments` and `…/comments/internal`
- event type `ticket.mentioned`

## Task

1. Migration `0093`: `ticket.mentioned` joins the `outbox_event_type_check`.
2. `listTicketMentionable` (active users with `ticket.read`), `resolveMentions` (never the author, only readers) and `notifyMentions` (one `ticket.mentioned` delivery per channel of each mentioned colleague).
3. Both comment routes take `mentions`; `applyInternalAction` stores the mentioned `{ id, name }` in the event payload and notifies inside the same transaction, so an idempotent replay notifies nobody twice.
4. Tests: only mentioned readers are notified, never the author, a user without `ticket.read` is ignored, a replay notifies once.

## Non-goals

- No edit and no delete of a comment (comments stay append-only).
- A mentioned colleague without a confirmed channel gets no message (same rule as `ticket.assigned`, ADR-0037).
- No user interface (WP-M59-02).

## Acceptance

```bash
npm run check
```

## Handoff

- Follow-up WP: WP-M59-02 (the comment field with the list after `@`, the inbox text and the history marks).
