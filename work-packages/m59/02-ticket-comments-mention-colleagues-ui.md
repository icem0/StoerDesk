# WP-M59-02: the comment field mentions colleagues with @ (UI)

format: ctx-256k
status: done
depends-on: WP-M59-01
phase: 59
milestone: m59
context-budget: 60k tokens
spec: docs/DECISIONS/0085-ticket-comments-mention-colleagues.md
spec-lines: 50
changed-lines: 320

files-read:

- PLAN.md §3, §4.1, §17
- apps/web/src/features/oncall/shift-comments.tsx
- apps/web/src/features/tickets/ticket-detail-page.tsx

files-write:

- apps/web/src/features/tickets/mention-textarea.tsx
- apps/web/src/features/tickets/ticket-detail-page.tsx
- apps/web/src/features/notifications/inbox-page.tsx
- apps/web/src/admin/delivery-page.tsx
- apps/web/src/i18n/locales/de/common.json
- apps/web/src/i18n/locales/en/common.json
- apps/web/src/i18n/locales/de/ticket.json
- apps/web/src/i18n/locales/en/ticket.json
- apps/web/src/features/tickets/__tests__/mention-textarea.test.tsx

interfaces:

- `MentionTextarea`, `renderMentions`

## Task

1. `MentionTextarea`: typing `@` opens the list of `GET /api/v1/tickets/mentionable` (arrow keys, Enter/Tab, Escape), shows who is notified; a taken user stays mentioned while the `@Name` stays in the text.
2. The comment field of the ticket detail uses it for the normal and the internal comment, sends `mentions`, also from the offline queue; the history marks the mentioned names.
3. Inbox text „X hat dich im Ticket … erwähnt“, the label on the delivery page, texts de/en.
4. Tests: the list after `@`, taking a user, dropping the mention again.

## Non-goals

- No edit and no delete of a comment.

## Acceptance

```bash
npm run check
```

## Handoff

- Follow-up WP: none
- Phase 59 is closed: WP-M59-01 and WP-M59-02 are done.
