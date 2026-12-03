# WP-M53-13b: the readiness note and the year report read the pattern list

format: ctx-256k
status: planned
depends-on: WP-M53-13
phase: 53
milestone: m53
context-budget: 60k tokens
spec: specs/04-oncall.md §4a.3.3
spec-lines: 60
changed-lines: 300

files-read:

- PLAN.md §8, §17
- docs/DECISIONS/0080-one-plan-of-a-pool-is-one-shift-per-week.md
- apps/api/src/oncall/readiness-report.ts
- apps/api/src/oncall/year-report.ts


files-write:

- apps/api/src/oncall/pattern-text.ts
- apps/api/src/oncall/readiness-report.ts
- apps/api/src/oncall/year-report.ts
- apps/api/src/oncall/__tests__/readiness-report.integration.spec.ts
- apps/api/src/oncall/__tests__/year-report.integration.spec.ts

interfaces:

- `patternsText(patterns, locale)` — „Mo–Do 07:00–17:00, Fr 07:00–12:00“

## Task

1. `patternsText` names the blocks with grouped weekdays.
2. The readiness note and the year report name every block of a shift and cover the moment by the list.
3. Tests.

## Non-goals

- No change of the shifts of the older plan.

## Acceptance

```bash
npm run check
```

## Handoff

- Follow-up WP: WP-M53-13c
