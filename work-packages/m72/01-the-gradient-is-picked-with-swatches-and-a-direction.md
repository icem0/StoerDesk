# WP-M72-01: the gradient is picked with swatches and a direction

format: ctx-256k
status: done
depends-on: WP-M54-03
phase: 72
context-budget: 60k tokens
spec: specs/13-ui.md
spec-lines: 10
changed-lines: 420

files-read:

- PLAN.md §3, §16, §17
- apps/web/src/settings/branding-page.tsx
- apps/web/src/styles.css

files-write:

- packages/shared/src/schemas/settings.ts
- apps/api/src/settings/branding.ts
- apps/api/src/settings/__tests__/branding.integration.spec.ts
- apps/web/src/settings/gradient-picker.tsx
- apps/web/src/settings/branding-page.tsx
- apps/web/src/settings/__tests__/branding-page.test.tsx
- apps/web/src/components/Shell.tsx
- apps/web/src/styles.css
- apps/web/src/i18n/locales/de/common.json
- apps/web/src/i18n/locales/en/common.json

interfaces:

- `gradientAngle` (0–359, default 160) in the branding row, its answer and its PUT body
- `--brand-gradient-angle` on the shell root

## Task

The owner found the gradient of „Darstellung“ clumsy (a select plus a hex
field) and named the look of his project Castel as the model. The gradient is
now one part: a switch turns it on and off, a row of swatches picks its colour
(the first swatch is the accent colour, the rainbow swatch opens the colour
picker for any tone), a segmented control chooses „Linear“ or „Kreisförmig“,
and a slider with a turning arrow sets the direction of the linear gradient.
The direction is new and is stored as `gradientAngle`.

## Non-goals

- No change of the other colours of the page and of the general layout (WP-M72-02).

## Acceptance

```bash
npm run check
```

## Handoff

- Files changed: see `files-write`.
- Interfaces added: `gradientAngle`, `--brand-gradient-angle`.
- Verified: branding page test (switch, swatch, kind, direction, saved body), branding integration spec.
