# WP-M47-02: the inbox page is a notification system (web)

format: ctx-256k
status: done
depends-on: WP-M47-01
phase: 47
milestone: m47
context-budget: 50k tokens
spec: specs/10-notifications.md §11.18
spec-lines: 30
changed-lines: 620

files-read:

- PLAN.md §3, §3.1, §17, §18
- docs/DECISIONS/0067-the-inbox-is-a-notification-system.md
- apps/web/src/features/tickets/ticket-list-page.tsx (the priority badge)

files-write:

- apps/web/src/features/notifications/inbox-page.tsx
- apps/web/src/features/notifications/__tests__/inbox-page.test.tsx
- apps/web/src/i18n/locales/de/common.json
- apps/web/src/i18n/locales/en/common.json
- specs/10-notifications.md

interfaces:

- `/notifications?unread=true&category=&group=`

## Task

The page `/notifications` of ADR-0067 on the API of WP-M47-01:

1. An entry shows the priority badge, the readable text with the link, the
   time of the latest message, „3× gemeldet · zuerst …“, „Neu“ or „Erledigt“,
   the object with its location, the short text, the status chip with the
   configured name and color, the stage, the reason, the user group and the
   line of the way („Push ✓ · E-Mail ✗“).
2. Opening the link marks the entry as read; „Alle als gelesen markieren“;
   an entry of a finished ticket has no „Quittieren“.
3. Sections „Heute“, „Gestern“, „Älter“; filters „Nur offene“, „Art“ and
   „Benutzergruppe“ in the URL; „Mehr laden“ replaces the page size.

## Non-goals

- The bell and the alarm band keep their count route (the count follows
  ADR-0067 on the server).

## Acceptance

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run test:run
npm run i18n:check
npm run wp:check
```

## Handoff
