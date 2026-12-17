# WP-M75-01: one corner and one distance for every tile

format: ctx-256k
status: done
depends-on: WP-M72-02
phase: 75
context-budget: 100k tokens
spec: specs/13-ui.md §14
spec-lines: 20
changed-lines: 700

files-read:

- PLAN.md §3, §14, §16, §17
- apps/web/src/styles.css
- apps/web/src/components/detail-tile.tsx
- apps/web/src/features/tickets/ticket-detail-page.tsx

files-write:

- apps/web/src/styles.css
- apps/web/src/components/detail-tile.tsx, apps/web/src/components/Shell.tsx, apps/web/src/components/help-popover.tsx
- apps/web/src/features/tickets/ticket-detail-page.tsx, ticket-timeline.tsx, mention-textarea.tsx, comment-attachments.tsx, location-share-panel.tsx
- apps/web/src/settings/branding-page.tsx
- packages/shared/src/schemas/settings.ts, apps/api/src/settings/branding.ts
- tiles and dialogs that drew their own corner (dashboard, channels, login, password, shift dialog, update panel, workflow save bar, one-time secret panels, inbox, notifications)
- the tests of the touched files, the locales `ticket.json` and `common.json`

interfaces:

- CSS: `--tile-radius`, `--tile-gap`, `.tile-stack`, `.tile-radius`, `.tile-inner-radius`
- `BrandingResponse.cornerRadius` (px, 0–24, default 12), `UpdateBrandingRequest.cornerRadius?`
- `DetailField` beside `DetailTile`; `labelShown()` of the timeline

## Task

The owner found the interface uneven: some tiles were round, others square,
and the distances between them changed from page to page. In the ticket view
„Eskalation & Aktionen“ and the comment field stood in one tile.

- „Eskalation & Aktionen“ and „Kommentar erfassen“ are two tiles. The switch
  „Interner Kommentar“ sits in the header of the comment tile; the hints under
  the field (mention, spell check) move into the help of the page.
- Every tile reads one corner (`--tile-radius`) and one distance
  (`--tile-gap`, 1.25 rem, 1.5 rem from 640 px). `DetailTile` is a `panel`;
  the timeline, the object and the origin of the report are `DetailTile`s,
  their values a label/value grid instead of a table that ran out of a phone.
- A column that holds two tiles uses the distance of the tiles, whatever gap
  the page wrote.
- „Darstellung“ carries the slider „Eckenrundung der Kacheln“ (0–24 px,
  default 12); the shell writes it on its root and on the document, so a dialog
  in the body follows it.
- Phone: the stage buttons stand in two columns, status, priority and the
  header actions share one row, the save button spans the width, the timeline
  shows only as many numbers as fit.
- The disabled save button of the comment was unreadable in the light theme
  (text and surface the same slate); it is a quiet surface with readable text.

## Non-goals

- No change of the order or of the actions of the ticket view.
- Small inner blocks (inputs, badges, buttons outside the ticket view) keep their own corner.

## Acceptance

```bash
npm run check
```

## Handoff

- Verified: web unit tests (907), branding integration spec; screenshots of
  the ticket view, `/admin/branding` and `/settings` on an iPhone 13 and a
  desktop, dark and light, and with the corner at 0 px.
