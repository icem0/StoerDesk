# WP-M79-01: one build for every page

format: ctx-256k
status: done
depends-on: WP-M75-01
phase: 79
context-budget: 100k tokens
spec: specs/13-ui.md §14.15
spec-lines: 40
changed-lines: 800

files-read:

- PLAN.md §3, §14, §16, §17
- apps/web/src/styles.css
- apps/web/src/components/admin-layout.tsx
- apps/web/src/admin/contacts-page.tsx

files-write:

- apps/web/src/styles.css
- apps/web/src/components (admin-layout, status-badge, stage-icon-picker, error pages)
- the pages of `apps/web/src/admin` and `apps/web/src/settings`
- the pages of `apps/web/src/features` (objects, tickets, oncall, notifications, stats, customer, legal)
- apps/web/src/auth (the forms)
- apps/web/src/__tests__/page-design.test.ts and the tests of the touched files
- the locales `settings.json` (de, en)

interfaces:

- CSS: `.page-stack`, `.panel-attention`, `.panel-danger`, `.panel-off`, `.status-badge`, `--field-border`
- `statusBadgeStyle()` also hands the colour out as `--status-color`

## Task

The owner found `/admin/contacts` different from the other pages and asked for
a review of the design of all pages. The review took every route (59) on a
desktop and on a phone, in the dark and in the light theme.

- A page is a column (`page-stack`): the link back, the title, the action, one
  tile per section. Forms, filters and tables that stood on the bare page moved
  into tiles; the link back stands above the title everywhere.
- Fields have one outline, one surface and one corner; main buttons have one
  height, one corner and the accent colour. „Löschen“ is an outline everywhere.
- The create pages lead back with the link; their button „Abbrechen“ is gone.
- Help texts that still stood in the page moved into the „Hilfe“ panel.
- The scopes of an API key and the priority in the portal show their name
  instead of a raw key; the portal draws the `StatusBadge`.
- Light theme: status names, grey buttons and notices were nearly unreadable.
  The status badge keeps its colour and darkens the text, the grey areas and
  the dark areas of a notice turn light.
- Phone: the preview of the stickers and the tiles of „Darstellung“ no longer
  run out of the screen.
- A guard test keeps new pages of the administration in this build.

## Non-goals

- No change of a function, a permission or a route.
- The public pages keep their dark surface.

## Acceptance

```bash
npm run check
```

## Handoff

- Verified: web unit tests, screenshots of all 59 routes on a desktop and an
  iPhone 13, dark and light, with a check for overflow, loose fields and
  headings outside a tile.
