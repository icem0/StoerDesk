# WP-M54-02: the symbols are redrawn (web)

format: ctx-256k
status: done
depends-on: WP-M54-01
phase: 54
milestone: m54
context-budget: 60k tokens
spec: PLAN.md §14
spec-lines: 80
changed-lines: 260

files-read:

- PLAN.md §3, §14, §17
- apps/web/src/components/Shell.tsx
- apps/web/src/styles.css

files-write:

- apps/web/src/components/icon.tsx

interfaces:

- `Icon` and `IconName` keep their contract

## Task

1. Redraw the symbols whose paths were malformed or did not show their subject: user, group, palette, package, shield, tag, sliders, refresh-cw, radio, key, settings, ticket.
2. Keep the 24 px grid, `currentColor`, stroke 1.8, round joins; every symbol stays `aria-hidden`.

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

- Verified: web tests, typecheck, lint and a rendered sheet of all symbols.
