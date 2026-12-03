# WP-M55-01: one frame for every page, its colour under „Darstellung“ (web)

format: ctx-256k
status: done
depends-on: WP-M54-03
phase: 55
milestone: m55
context-budget: 70k tokens
spec: PLAN.md §14
spec-lines: 80
changed-lines: 600

files-read:

- PLAN.md §3, §14, §17
- apps/web/src/components/Shell.tsx
- apps/web/src/styles.css
- apps/web/src/settings/branding-page.tsx
- apps/api/src/settings/branding.ts

files-write:

- packages/shared/src/schemas/settings.ts
- apps/api/src/settings/branding.ts
- apps/web/src/components/Shell.tsx
- apps/web/src/styles.css
- apps/web/src/settings/branding-page.tsx
- apps/web/src/i18n/locales/de/common.json
- apps/web/src/i18n/locales/en/common.json
- apps/web/src/components/__tests__/shell.test.tsx
- apps/web/src/settings/__tests__/branding-page.test.tsx
- apps/api/src/settings/__tests__/branding.integration.spec.ts

interfaces:

- branding row: `panelColor` (`#rrggbb` or `''`)
- CSS classes `page-panel` (frame of a page) and `panel` (frame of a section)

## Task

1. The branding row carries an optional frame colour `panelColor`.
2. `Shell.tsx` frames every internal page in one `page-panel`; on a phone the
   frame runs edge to edge as a sheet, so no width is lost.
3. `styles.css` defines `page-panel` and `panel` from the theme variables; the
   frame colour tints background and border in the dark and the light theme.
4. The copied frame class strings of the pages become `panel`.
5. „Darstellung“ sets the frame colour (hex, picker, reset) and the preview shows it.
6. Tests: the shell frames the page, the branding page saves the colour, the API
   stores and validates it.

## Non-goals

- No change of the public pages (report form, status page, portal, wall display).
- No change of the emergency notice (`PLAN.md` §2).

## Acceptance

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run test:run
npm run i18n:check
npm run wp:check
```

## Handoff

- Open.

## Handoff

- Done: `panelColor` in the schema and the branding row (`#rrggbb` or empty);
  `Shell.tsx` frames every internal page in `.page-panel` (edge to edge on a
  phone); `styles.css` defines `.page-panel` and `.panel` from the theme variables;
  the copied frame strings of the pages (≈80 places in 44 files) are `panel`;
  Darstellung sets the frame colour (hex, picker, reset) with a preview.
- Not changed on purpose: input fields, modal dialogs (`shadow-*`), tables and
  small inset boxes keep their own classes.
- Open follow-ups: none.
