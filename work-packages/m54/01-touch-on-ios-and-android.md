# WP-M54-01: the touch of iOS and Android (web)

format: ctx-256k
status: done
depends-on: —
phase: 54
milestone: m54
context-budget: 60k tokens
spec: PLAN.md §14
spec-lines: 80
changed-lines: 90

files-read:

- PLAN.md §3, §14, §17
- apps/web/src/components/Shell.tsx
- apps/web/src/styles.css

files-write:

- apps/web/src/styles.css
- apps/web/index.html
- apps/web/src/components/Shell.tsx

interfaces:

- CSS only; no new interface

## Task

1. `touch-action: manipulation` on every element (`:where(*)`), so the double-tap zoom stays off inside the horizontally scrolling tables and the tab strip too.
2. Form fields keep at least 16 px on a touch screen (`pointer: coarse`): iOS Safari no longer zooms into a focused field.
3. No tap highlight, no text size adjust after rotation, no long-press callout or selection on buttons and menu entries.
4. The header respects the top safe area, the main area the bottom one; `apple-mobile-web-app` meta tags and the apple touch icon.

## Non-goals

- No change of the emergency notice (`PLAN.md` §2).
- No feature of another work package of phase 50.

## Acceptance

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run test:run
npm run i18n:check
npm run wp:check
```

## Handoff

- Verified: `npm run check`. Real devices are not available in this container; the iOS focus zoom and the double tap are unverified on hardware.
