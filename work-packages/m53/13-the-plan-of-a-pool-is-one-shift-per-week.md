# WP-M53-13: the plan of a pool is one shift per week (core)

format: ctx-256k
status: done
depends-on: WP-M53-12
phase: 53
milestone: m53
context-budget: 60k tokens
spec: specs/04-oncall.md §4a.3.3
spec-lines: 60
changed-lines: 620

files-read:

- PLAN.md §8, §17
- docs/DECISIONS/0080-one-plan-of-a-pool-is-one-shift-per-week.md
- packages/shared/src/oncall.ts
- apps/api/src/oncall/service.ts
- apps/api/src/oncall/coupling.ts


files-write:

- packages/shared/src/oncall.ts
- apps/api/src/db/schema.ts
- apps/api/src/db/migrations/0084_oncall_shift_pattern_blocks.sql
- apps/api/src/db/migrations/meta/_journal.json
- apps/api/src/oncall/service.ts
- apps/api/src/oncall/coupling.ts
- apps/api/src/oncall/ical.ts
- apps/api/src/oncall/routes.ts
- packages/shared/src/__tests__/oncall.test.ts
- apps/api/src/oncall/__tests__/week-plan.integration.spec.ts

interfaces:

- `generateOncallWeekSlots({ from, to, blocks })`, `parseOncallPatterns(stored)`
- `oncall_shifts.pattern_blocks`

## Task

The office: „Ein Pool hat einen Schichtplan, und das ist dann eine Schicht — am Stück.“

1. Migration `0084`: `oncall_shifts.pattern_blocks` (jsonb, nullable).
2. `generateOncallWeekSlots`: one slot per week from the first window start to the last window end, with every block as pattern; equal blocks are one.
3. `parseOncallPatterns`, `isCoveredByPattern` over a list; the generator of the service stores the list.
4. The coupling, the reachable duty and the iCal feed read the list.
5. Tests: the office plan is one shift, a second run creates none, the coverage per block, the iCal entry per block.

## Non-goals

- No change of the shifts of the older plan.

## Acceptance

```bash
npm run check
```

## Handoff

- Follow-up WP: WP-M53-13b
