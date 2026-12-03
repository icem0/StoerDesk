# WP-M53-13c: the texts of the duty plan name one shift per week (web)

format: ctx-256k
status: planned
depends-on: WP-M53-13b
phase: 53
milestone: m53
context-budget: 60k tokens
spec: specs/04-oncall.md §4a.3.3
spec-lines: 60
changed-lines: 160

files-read:

- PLAN.md §8, §17
- docs/DECISIONS/0080-one-plan-of-a-pool-is-one-shift-per-week.md
- apps/web/src/i18n/locales/de/oncall.json


files-write:

- apps/web/src/i18n/locales/de/oncall.json
- apps/web/src/i18n/locales/en/oncall.json
- apps/web/src/i18n/locales/de/help.json
- apps/web/src/i18n/locales/en/help.json
- apps/web/src/admin/__tests__/oncall-page.test.tsx

interfaces:

- the explanation of „Dienstzeiten je Pool“

## Task

1. The ⓘ and the hint of the plan say: all blocks of a pool make one shift per week, planned in one piece.
2. The hint names that the admin deletes the future shifts of the old plan before he generates again.
3. Test: the hint renders.

## Non-goals

- No change of the shifts of the older plan.

## Acceptance

```bash
npm run check
```

## Handoff

- Follow-up WP: none
