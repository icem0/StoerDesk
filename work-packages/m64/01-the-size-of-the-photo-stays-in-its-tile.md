# WP-M64-01: the size of the photo stays in its tile

format: ctx-256k
status: done
depends-on: WP-M63-03
phase: 64
milestone: m64
context-budget: 20k tokens
spec: specs/13-ui.md §14.1, specs/06-report-form.md §7.4
spec-lines: 20
changed-lines: 60

files-read:

- PLAN.md §16, §17
- specs/13-ui.md §14.1
- specs/06-report-form.md §7.4
- apps/web/src/features/tickets/ticket-detail-page.tsx

files-write:

- apps/web/src/features/tickets/ticket-detail-page.tsx
- apps/web/src/features/tickets/__tests__/ticket-detail-photos.test.tsx
- work-packages/m64/01-the-size-of-the-photo-stays-in-its-tile.md
- work-packages/README.md
- PLAN.md
- CHANGELOG.md

interfaces:

- the photo tile of the ticket detail page (`data-testid="photo-tile"`)
- the size bar of the photo (`data-testid="photo-size"`)

## Task

The ticket detail page shows the photos of a ticket as a grid of tiles
(`specs/13-ui.md` §14.1). Every tile carries the size of the photo as a bar
over the image (`detail.photos.sizeKB`, e.g. „131.1 kB“). The bar is placed
with `absolute bottom-0 left-0 right-0` — but the tile itself was not
positioned. The bar therefore had no containing block inside the tile: it
left the tile and lay over the whole page as a black band, below the image
and across the full width of the page.

1. `apps/web/src/features/tickets/ticket-detail-page.tsx`: the tile of a photo
   gets the class `relative` and the marker `data-testid="photo-tile"`. The
   tile is the containing block of the size bar, so the bar lies over the
   image at its lower edge and never leaves the tile.
2. The size bar gets the marker `data-testid="photo-size"`.
3. `apps/web/src/features/tickets/__tests__/ticket-detail-photos.test.tsx`:
   the new test renders the detail page with one photo, expects the image
   with its source and its size („131.1 kB“), and expects the tile to be the
   containing block of the size bar (the class `relative` and the bar as a
   child of the tile).

## Non-goals

- No change of the layout of the gallery, of the lightbox or of the photo
  upload of the report form.
- No change of the API, of the stored photos and of the texts.
- No new page and no new module.

## Acceptance

Run and report the exact commands:

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run test:run
npm run wp:check
```

Expected result: all green; the new test fails before the change (the tile
has no `relative`) and passes after it.

## Handoff

- Files changed: the tile of the photo in the detail page, the new test, the
  work package, the backlog of the work packages, the plan and the changelog.
- Interfaces added: the two markers `photo-tile` and `photo-size`.
- Verified: the root cause in a browser (Chromium) — before the change the
  bar was placed at the full width of the viewport below the photo, after the
  change it lies inside the tile; the new test fails before the change.
- Follow-up WP: none.
- Open question (if any): none.
