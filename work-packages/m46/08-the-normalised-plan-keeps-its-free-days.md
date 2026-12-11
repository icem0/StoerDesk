# WP-M46-08: the normalised plan keeps its free days

format: ctx-256k
status: done
depends-on: —
phase: 46
milestone: m46
context-budget: 30k tokens
spec: specs/04-oncall.md §4a.3.3, §4a.3.4; ADR-0044
spec-lines: 60
changed-lines: 120

files-read:

- PLAN.md §17, §18
- docs/DECISIONS/0044-consecutive-days-form-one-duty-block.md
- packages/shared/src/oncall.ts (`mergeOncallBlocks`, `oncallBlockWeekdays`)
- apps/api/src/oncall/service.ts (`generateShifts`, the reader of the plan)
- apps/api/src/oncall/pools.ts (the writer of the plan)

files-write:

- packages/shared/src/oncall.ts
- packages/shared/src/**tests**/oncall.test.ts
- apps/api/src/oncall/**tests**/duty-blocks.integration.spec.ts

interfaces:

- `mergeOncallBlocks(blocks)` keeps its signature; two blocks of the same
  daily window merge only when **every** weekday between them is covered by
  that same window — a free weekday separates them like a covered one

## Task

The review of the readiness planning on 2026-11-27 found that the
normalisation of ADR-0044 changes the duty. A pool with Monday 08:00–16:00 and
Wednesday 08:00–16:00 and a free Tuesday is normalised to the block
**Monday to Wednesday** 08:00–16:00: the generator then creates a shift whose
pattern covers Tuesday, the ticket coupling (§4a.6) offers tickets on Tuesday
and the iCal feed shows Tuesday as duty. Reproduced with the shared function:

```text
mergeOncallBlocks(resolveOncallBlocks([
  { weekday: 1, start: '08:00', end: '16:00' },
  { weekday: 3, start: '08:00', end: '16:00' },
]))
→ [{ fromWeekday: 1, toWeekday: 3, start: '08:00', end: '16:00' }]
```

The cause is the gap loop in `mergeOncallBlocks`
(`packages/shared/src/oncall.ts`): it asks only whether a weekday between two
blocks belongs to **another** window (`windowOf.has(...)`) and treats a free
weekday as no separation. ADR-0044 decision 2 says the opposite: the covered
weekdays stay the same.

1. `mergeOncallBlocks`: merge a weekday into the running block only when it is
   the direct successor of `to` in the week of Monday to Sunday. Any gap — a
   free weekday or a weekday of another window — closes the block. The JSDoc
   names the rule „consecutive weekdays only“.
2. Shared tests: Monday + Wednesday with a free Tuesday stay two blocks;
   Monday to Wednesday as day windows still become one block; the existing
   cases (office plan, seven days, contradictory plan) stay green. A property
   test over random plans asserts that the set of covered weekdays and their
   window is the same before and after the normalisation.
3. Integration test: a pool stored with the two day windows generates two
   shifts per week whose patterns are `1` and `3`, never `1,2,3`.

## Non-goals

- No migration: a plan that was already stored merged by the faulty rule
  cannot be told apart from a plan the admin entered that way — the office
  checks the plans of its pools once by hand.
- Shifts that were generated with the wrong pattern are not changed (§4a.9);
  the admin deletes and regenerates them.
- No change of the plan editor in the administration.

## Acceptance

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run test:run
npm run wp:check
```

Expected: all green; the Monday + Wednesday case fails before the change. The
integration test needs the database — without it the gate is reported as
unverified (`PLAN.md` §18).

## Handoff

- Files changed: `packages/shared/src/oncall.ts`,
  `packages/shared/src/__tests__/oncall.test.ts`,
  `apps/api/src/oncall/__tests__/duty-blocks.integration.spec.ts`,
  `CHANGELOG.md`, `docs/REPO-MAP.md`, `work-packages/README.md`
- Interfaces added: none — `mergeOncallBlocks(blocks)` keeps its signature
- Verified: `npm run check:static`; the targeted Vitest run of the shared unit
  tests and the duty-block integration tests (83 shared tests, 3 integration
  tests). The integration criterion follows ADR-0080, accepted after this WP:
  one weekly shift carries Monday and Wednesday as two separate patterns.
- Follow-up WP: none
- Open question (if any): does the office have pools whose stored plan was
  merged across a free day? A plan written through the administration since
  ADR-0044 was stored normalised, so the free day is lost in the row.
