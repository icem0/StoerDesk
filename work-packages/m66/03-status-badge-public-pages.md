# WP-M66-03: the status badge on the public pages

format: ctx-256k
status: done
depends-on: WP-M66-02
phase: 66
milestone: m66
context-budget: 40k tokens
spec: specs/07-escalation.md §7.13
spec-lines: 10
changed-lines: 200

files-read:

- apps/web/src/components/status-badge.tsx

files-write:

- apps/web/src/features/tickets/status-page.tsx
- apps/web/src/features/tickets/object-ticket-page.tsx
- apps/web/src/features/tickets/report-form-parts.tsx
- apps/web/src/features/tickets/qr-history-page.tsx
- apps/web/src/features/tickets/qr-landing-page.tsx
- work-packages/m66/03-status-badge-public-pages.md

interfaces:

- the badge `data-testid="status-badge"` of the status page and the object ticket view

## Task

The public status page, the object ticket view, the QR landing page, the QR
history and the open reports of the report form showed the status in a fixed
sky blue or as plain text. They draw it with `StatusBadge` now — the same name
and colour as the internal pages.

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

- Files changed: the public pages use `StatusBadge`.
- Verified: the shared, web and API tests (with a database).
- Follow-up WP: none.
