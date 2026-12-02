# WP-M50-03: Darstellung — background, gradient, logo and app icon

format: ctx-256k
status: done
depends-on: WP-M50-02
phase: 50
milestone: m50
context-budget: 60k tokens
spec: PLAN.md §14
spec-lines: 80
changed-lines: 700

files-read:

- PLAN.md §3, §14, §17
- apps/web/src/components/Shell.tsx
- apps/web/src/styles.css

files-write:

- packages/shared/src/schemas/settings.ts
- apps/api/src/settings/branding.ts
- apps/web/src/settings/branding-page.tsx
- apps/web/src/components/Shell.tsx
- apps/web/src/styles.css
- apps/web/src/i18n/locales/de/common.json
- apps/web/src/i18n/locales/en/common.json
- apps/api/src/settings/__tests__/branding.integration.spec.ts
- apps/web/src/settings/__tests__/branding-page.test.tsx

interfaces:

- branding row: `backgroundColor`, `backgroundGradient` (`none`/`linear`/`radial`), `gradientColor`, `icon`

## Task

1. The branding row carries a background colour, a gradient kind with its second colour and an app icon (PNG data URL, bytes verified like the logo).
2. The shell paints the background as a tint that keeps the text readable in the dark and the light theme, shows the uploaded logo instead of the product logo, and sets favicon and apple touch icon from the uploaded icon.
3. The page „Darstellung“ is ordered in sections (Marke, Farben, Ticketansicht); every colour is one row of picker and hex field; a preview shows background and gradient.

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

- Verified: `npm run check:static`, the web tests and the branding integration test. The PWA manifest icons stay the product icons; the uploaded icon replaces favicon and apple touch icon at runtime.
