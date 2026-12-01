# WP-M48-02: The inbox names the kind of a task

format: ctx-256k
status: done
depends-on: WP-M47-02
phase: 48
milestone: m48
context-budget: 40k tokens
spec: specs/10-notifications.md §11.18, ADR-0069
spec-lines: 120
changed-lines: 420

files-read:

- specs/10-notifications.md (§11.18)
- apps/api/src/notifications/items.ts
- apps/web/src/features/notifications/inbox-page.tsx

files-write:

- apps/api/src/notifications/items.ts
- apps/web/src/features/notifications/inbox-page.tsx
- apps/web/src/i18n/locales/de/common.json
- apps/web/src/i18n/locales/en/common.json

interfaces:

- the filter `category` of `GET /api/v1/notifications/items`: `notification.*` is `system`
- `categoryOf(item)` of the inbox page

## Task

1. The filter `ticket` excludes the events `notification.*`, the filter `system` includes them.
2. Every task shows its kind as a colored badge („Art: Ticket“, „Art: Bereitschaft“, „Art: System“) and a colored left border.
3. The tasks of the system stand in a block of their own below the tickets; they carry no ticket number, object, status or delivery line.
4. Tests: the web test of the inbox and an integration test of the filter.

## Non-goals

- No new category and no new event type.
- No change of the write rule of ADR-0068.

## Acceptance

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run test:run
npm run wp:check
```

Expected: all green.

## Handoff

- Files changed: see `files-write`
- Interfaces added: see `interfaces`
- Verified: typecheck, lint, test:run against a local PostgreSQL 16, wp:check
- Follow-up WP: none
- Open question: none

## Record

The alarm of a failed delivery names the ticket of the failed message, so the filter and the page filed it as a ticket task. The kind of a task is now one value on both sides, and the failed delivery is a task of the system. The old web test that required the ticket link in that task encoded the former decision of ADR-0068 and was rewritten to the new one.
