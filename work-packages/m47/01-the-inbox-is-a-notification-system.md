# WP-M47-01: the inbox is a notification system — one entry per message (API)

format: ctx-256k
status: done
depends-on: none
phase: 47
milestone: m47
context-budget: 90k tokens
spec: specs/10-notifications.md §11.18
spec-lines: 60
changed-lines: 720

files-read:

- PLAN.md §3, §3.1, §6, §17, §18
- docs/DECISIONS/0052-the-task-and-the-protocol.md
- docs/DECISIONS/0062-the-failed-delivery-reaches-the-mailbox.md
- apps/api/src/notifications/outbox.ts (`enqueuePersonalDeliveries`)
- apps/api/src/escalation/actions.ts (`dispatchEscalationActions`)

files-write:

- apps/api/src/db/schema.ts
- apps/api/src/db/migrations/0070_notification_item_subject.sql
- apps/api/src/db/migrations/meta/_journal.json
- apps/api/src/notifications/items.ts
- apps/api/src/notifications/alarm.ts
- apps/api/src/notifications/outbox.ts
- apps/api/src/notifications/routes.ts
- apps/api/src/escalation/actions.ts
- apps/api/src/notifications/__tests__/items-subject.integration.spec.ts
- packages/shared/src/__tests__/notification.test.ts
- packages/shared/src/schemas/notification.ts
- docs/DECISIONS/0068-the-inbox-is-a-notification-system.md

interfaces:

- `notification_items.subject_key`, `occurrences`, `last_at`; unique (user, event, subject)
- `subjectKeyOf`, `itemKeyOf`, `writeItems` (upsert), `readItems` → `ItemPage`, `markAllItemsRead`
- `GET /api/v1/notifications/items?category=&groupId=` → `{ items, groups, hasMore }`
- `POST /api/v1/notifications/items/read-all`

## Task

The office: „ich will mehr Informationen haben, aber nicht für ein und dieselbe
Nachricht drei Einträge — das soll kein Logfile sein, sondern ein
Benachrichtigungssystem.“

1. One entry per user, event and subject (ticket, shift, broken channel); a
   repeated message updates the entry, counts it, moves it up and makes it
   unread again; writes of one transaction count once. Migration `0070`
   merges the existing duplicates.
2. The entry carries the ticket as it stands now (status with configured
   names/color, priority, object, location, short text), the stage name, the
   reason (`targetKind` of the escalation action), the user group (pool
   group) and the latest delivery state per channel.
3. A terminal status (`is_terminal`) finishes the entries of its ticket: they
   no longer count and leave „open only“.
4. The API of the page: `read-all`, the filters `category` and `groupId`, the
   groups of the filter and `hasMore`. The page itself is WP-M47-02.

## Non-goals

- No change of the escalation timer (phase 45) and of the delivery protocol
  page `/admin/delivery`.
- No new event types; which events are tasks stays as it is.

## Acceptance

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run test:run
npm run i18n:check
npm run wp:check
```

## Handoff

- The slice `specs/10-notifications.md` §11.18 is rewritten with the page in WP-M47-02.

- PR #31 (pool target reaches every pool member) touches the same `notify`
  branch of `actions.ts`; the two merge without a conflict.
