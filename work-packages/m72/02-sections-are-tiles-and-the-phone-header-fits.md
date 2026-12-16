# WP-M72-02: sections are tiles and the phone header fits

format: ctx-256k
status: done
depends-on: WP-M72-01
phase: 72
context-budget: 80k tokens
spec: specs/13-ui.md §14
spec-lines: 20
changed-lines: 320

files-read:

- PLAN.md §3, §14, §16, §17
- apps/web/src/styles.css
- apps/web/src/components/Shell.tsx
- apps/web/src/settings/settings-menu.tsx

files-write:

- apps/web/src/styles.css
- apps/web/src/components/Shell.tsx
- apps/web/src/settings/settings-menu.tsx
- apps/web/src/settings/settings-page.tsx
- apps/web/src/settings/__tests__/settings-menu.test.tsx
- apps/web/src/admin/*-page.tsx, apps/web/src/settings/*-page.tsx (the back link only)
- docs/repo-map/web.md

interfaces:

- CSS: `--card-bg`, `--card-border`, `--card-shadow` on the shell root; `.back-link`

## Task

The owner found the look of his project Castel more readable: one tile per
heading. StörDesk drew every page in a frame and every section as a second
frame inside it, with the heading on the border line, and the surfaces hardly
stood out from the page.

- The page frame (`page-panel`) draws nothing any more; every `panel` is a tile
  with a solid surface (dark `#0f172a`, light white), a soft shadow and 12 px
  corners, and the legend of a `fieldset.panel` is the first line inside it.
- The back link of the settings pages is one small pill (`.back-link`) above
  the title instead of a full-width bar or a bare link.
- The settings overview groups its entries in one tile per group; every entry
  carries its symbol in a tinted tile.
- Phone header: the company name stays visible (truncated), the version moves
  to wide screens, and the four menu entries share the width as a tab bar with
  the symbol over the name instead of a strip that cut „Bereitschaft“ off.

## Non-goals

- No change of the content or the order of any page.

## Acceptance

```bash
npm run check
```

## Handoff

- Verified: shell and settings menu tests; screenshots of `/settings` and `/admin/branding` on a phone and a desktop, dark and light.
