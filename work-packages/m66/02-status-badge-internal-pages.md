# WP-M66-02: the status badge on the internal pages

format: ctx-256k
status: done
depends-on: WP-M66-01
phase: 66
milestone: m66
context-budget: 40k tokens
spec: specs/07-escalation.md §7.13
spec-lines: 10
changed-lines: 200

files-read:

- specs/07-escalation.md §7.13
- apps/web/src/features/tickets/ticket-list-page.tsx
- apps/web/src/features/tickets/ticket-detail-page.tsx

files-write:

- apps/web/src/components/status-badge.tsx
- apps/web/src/components/__tests__/status-badge.test.tsx
- apps/web/src/features/tickets/ticket-list-page.tsx
- apps/web/src/features/tickets/__tests__/ticket-list-page.test.tsx
- apps/web/src/features/tickets/ticket-detail-page.tsx
- apps/web/src/features/tickets/ticket-detail-helpers.ts
- apps/web/src/features/tickets/ticket-send-page.tsx
- apps/web/src/features/dashboard/recent-tickets.tsx
- specs/07-escalation.md
- work-packages/m66/02-status-badge-internal-pages.md

interfaces:

- `StatusBadge({ status, size?, className?, testId? })`
- `useStatusDisplay()` (`keys()`, `label(key)`, `color(key)`)
- `statusBadgeStyle(color)`

## Task

Every internal page drew the status with a hard-coded Tailwind table and the
built-in translation, whatever the administration configured.

1. `StatusBadge` and `useStatusDisplay` read `GET /api/v1/statuses` once and
   draw a status in the name of the interface language and its colour (text in
   the colour, a tint behind it); the translation of the key and a grey stand
   in until the answer arrives.
2. The ticket list (row and status filter, which offers the active statuses in
   their order), the ticket view (badge and the error of a refused
   transition), the send page and the wall display use them; the fixed colour
   tables are gone. The history of the ticket view no longer marks the stage
   colour.
3. Tests: the badge (configured name and colour, fallback) and the list.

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

- Files changed: `StatusBadge`, `useStatusDisplay`, the pages that use them, the spec.
- Verified: the shared, web and API tests (with a database).
- Follow-up WP: none.
