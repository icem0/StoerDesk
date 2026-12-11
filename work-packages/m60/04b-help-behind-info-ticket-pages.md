# WP-M60-04b: the help of the ticket and object pages stands behind the info symbol

format: ctx-256k
status: done
depends-on: WP-M60-01
phase: 60
milestone: m60
context-budget: 40k tokens
spec: specs/13-ui.md
spec-lines: 60
changed-lines: 110

files-read:

- specs/13-ui.md §14.13
- apps/web/src/components/help-popover.tsx
- apps/web/src/__tests__/no-inline-help-text.test.ts

files-write:

- apps/web/src/features/tickets/internal-create-page.tsx
- apps/web/src/features/tickets/ticket-detail-page.tsx
- apps/web/src/features/tickets/ticket-send-page.tsx
- apps/web/src/features/tickets/__tests__/ticket-detail-comment.test.tsx
- apps/web/src/features/objects/object-import-page.tsx
- apps/web/src/features/objects/__tests__/object-import-page.test.tsx
- apps/web/src/features/objects/object-assignments.tsx

interfaces:

- none (text moves from the page into the ⓘ panel of `HelpPopover`)

## Task

The rule of `specs/13-ui.md` §14.13 says that a description never stands as text
inside a form or page: it opens in the panel of the ⓘ beside the label or the
heading. The guard test read only `src/admin` and `src/settings`, so the pages
under `src/features` still carried grey hint lines.

1. The internal report form moves the hints of object info, reporter and report
   time into the ⓘ of their labels.
2. The internal comment of the ticket detail and the copy button of the send view
   carry their hint in an ⓘ.
3. The CSV import (page and file field) and the object assignments move their
   hints into the ⓘ of their heading or label.

## Non-goals

- Warnings, states, captions of a QR code, field labels and pointers that carry a
  link stay visible (§14.13 item 4).
- The escalation part of the ticket detail (phase 45) is not touched.

## Acceptance

```bash
npm run check
```

## Handoff

- none
