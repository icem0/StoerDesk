# WP-M46-11: the delivery has no installation fallback

format: ctx-256k
status: planned
depends-on: WP-M46-10
phase: 46
milestone: m46
context-budget: 60k tokens
spec: specs/10-notifications.md §11.4, §11.7, §11.18; ADR-0066 decisions 2, 5, 6
spec-lines: 160
changed-lines: 600

files-read:

- PLAN.md §3, §4.1, §17
- docs/DECISIONS/0045-the-user-owns-the-channels.md, 0066-every-message-has-a-user-as-its-recipient.md
- specs/10-notifications.md §11.4, §11.7, §11.18
- apps/api/src/notifications/outbox.ts (`enqueueOutbox`, `enqueueOncallOutbox`, `drainOutbox`, `finishRow`)
- apps/api/src/notifications/receivers.ts (`personalRecipients`)
- apps/api/src/tickets/report.ts, apps/api/src/tickets/internal.ts (callers of `enqueueOutbox`)
- apps/api/src/notifications/items.ts (inbox items, task of §11.18)

files-write:

- apps/api/src/notifications/outbox.ts
- apps/api/src/notifications/receivers.ts
- apps/api/src/tickets/report.ts
- apps/api/src/tickets/internal.ts
- apps/api/src/notifications/items.ts
- apps/web/src/i18n/locales/de/notifications.json and apps/web/src/i18n/locales/en/notifications.json
- CHANGELOG.md (release note: add a `notify` action to stage „Neu“)
- tests: outbox unit/integration specs of the changed paths

interfaces:

- `enqueueOutbox` is removed; `ticket.created` writes no outbox row
- `personalRecipients(database, userIds)` has no `env` fallback; a user without a
  confirmed channel yields an inbox item and the task `notification.recipient_unreachable`
- the fallback of a failed personal row is the next confirmed channel of the **same user**

## Task

1. **No broadcast of a new ticket.** Remove the instance rows of
   `ticket.created` from the report and the internal creation; who learns about a
   new ticket is decided by the stage „Neu“ (ADR-0066 decision 2).
2. **No installation fallback.** `personalRecipients` and `enqueueOncallOutbox`
   no longer fill a user without a channel with `configuredChannels`; such a user
   gets the inbox item (visible under `/notifications`) and the administration
   one throttled task „Empfänger nicht erreichbar“ (§11.18).
3. **Fallback inside the user.** `drainOutbox` queues the next confirmed channel
   of the row's user instead of the next channel of the installation chain; a
   row without a user (alarm of the instance, §11.17) keeps the chain.
4. **Web Push in the inbox.** Every Web Push to a user is a personal row with an
   inbox item; `webPushChannel` without a `userId` is only used by the alarm of
   the instance. Test: a personal Web Push appears under `/notifications` with
   its state.

## Non-goals

- No change of the targets (WP-M46-09) or action timers (WP-M46-10).
- No change of the required channels (§11.9) or the channel overview UI.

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
- Verified: —
- Follow-up WP: none
- Open question (if any): none
