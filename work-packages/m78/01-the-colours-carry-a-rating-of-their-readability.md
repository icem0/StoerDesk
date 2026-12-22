# WP-M78-01: the colours carry a rating of their readability

format: ctx-256k
status: done
depends-on: WP-M75-01
phase: 78
context-budget: 60k tokens
spec: specs/13-ui.md §14.4
spec-lines: 40
changed-lines: 600

files-read:

- PLAN.md §3, §14, §16, §17
- apps/web/src/styles.css
- apps/web/src/components/Shell.tsx
- apps/web/src/settings/branding-page.tsx

files-write:

- apps/web/src/lib/readability.ts
- apps/web/src/settings/readability-rating.tsx, apps/web/src/settings/branding-page.tsx
- apps/web/src/features/tickets/ticket-detail-page.tsx, ticket-detail-helpers.ts
- the tests of the touched files, the locales `common.json`

interfaces:

- `rateReadability(theme, colors)`, `overallGrade(checks)`, `inkOnColor(color)`
- `ReadabilityRating({ colors })`

## Task

The owner wants a rating of the readability under „Darstellung“. It is read as
the contrast of the chosen colours.

- A tile „Lesbarkeit“ rates, for the dark and the light theme, every pair of
  text and surface the colours of the page decide: text on the page, text and
  secondary text on tiles, links and the active menu, text on buttons, the
  internal comment. Each line shows a sample, the contrast and a grade.
- Grades follow WCAG 2: 7:1 very good, 4.5:1 good, 3:1 limited, below poor. The
  overall rating is the weakest place.
- The rating measures the colours the interface paints (the mixes of
  `styles.css`), follows the fields before the save and never blocks the save.
- The explanation stands in the „Hilfe“ of the header only.
- The text of an internal comment takes a fixed ink: the light theme inverted
  the `slate` classes and wrote dark text on the dark red default.

## Non-goals

- No change of the default colours and no automatic correction of a colour.
- Status colours (`/admin/statuses`) are not rated.

## Acceptance

```bash
npm run check
```

## Handoff

- `THEME_MIX` repeats the shares of `styles.css`; `readability.test.ts` fails
  when the two drift apart.
