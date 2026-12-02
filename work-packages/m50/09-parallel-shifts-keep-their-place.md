# WP-M50-09: parallel shifts can be planned and keep their place

format: ctx-256k
status: done
depends-on: WP-M50-08
phase: 50
milestone: m50
context-budget: 70k tokens
spec: specs/04-oncall.md §4a.3
spec-lines: 60
changed-lines: 420

files-read:

- PLAN.md §8, §17
- packages/shared/src/oncall.ts
- apps/api/src/oncall/service.ts
- apps/api/src/oncall/routes.ts
- apps/web/src/features/oncall/readiness-calendar.tsx
- apps/web/src/features/oncall/planning-section.tsx

files-write:

- apps/api/src/db/schema.ts
- apps/api/src/db/migrations/0077_oncall_parallel_shifts.sql
- apps/api/src/db/migrations/meta/_journal.json
- apps/api/src/oncall/service.ts
- apps/api/src/oncall/routes.ts
- apps/web/src/features/oncall/readiness-calendar.tsx
- apps/web/src/features/oncall/planning-section.tsx
- apps/api/src/oncall/__tests__/parallel-shifts.integration.spec.ts
- apps/web/src/features/oncall/__tests__/readiness-calendar.test.tsx

interfaces:

- `oncall_shifts.slot`, unique `(pool_id, starts_at, ends_at, slot)`
- the order of the shifts: start, pool name, slot, id

## Task

The office reported: „es besteht ein Fehler, wenn man mehrere parallele oder
überlappende Schichten anlegen will — die geplanten Schichten schalten dann
um und ändern den Pool, zumindest in der Ansicht“ and „es soll möglich sein,
zeitlich überlappende oder parallele Schichten zu planen“.

Reproduced with three pools of the same hours (Verwaltung, Sicherheitstechnik,
Elektro) and with two equal blocks in one pool:

- The shifts of the same start had no fixed order — the API sorted by the
  start alone, the database answered the ties in any order, and after every
  write (an assignment) the rows of the calendar and of the weekly plan
  swapped their places: the same line named another pool.
- One pool could not hold two shifts of the same start: the unique key
  `(pool_id, starts_at)` let the generator skip the second block („skipped“)
  and the single create answer `500`.

0. The normalisation of the plan (ADR-0044) collapsed two equal blocks of a
   weekday into one: a weekday covered twice — with the same window or another
   one — is parallel duty, and the plan stays as it is.
1. Migration `0077`: `oncall_shifts.slot` (0 for every row), the key
   `(pool_id, starts_at)` becomes `(pool_id, starts_at, ends_at, slot)`.
2. The generator numbers equal slots of one run (0, 1, …) and stays
   idempotent on that key; the single create takes the next free slot.
3. The shift list, the warnings and the offers answer in the order start,
   pool name, slot, id.
4. The calendar and the weekly plan sort the shifts of a day the same way.
5. Tests: two equal blocks create two shifts, a second run creates none, the
   single create of a parallel shift answers 201, the order is stable.

## Non-goals

- No limit of the number of parallel shifts.

## Acceptance

```bash
npm run check
```

## Handoff

- Follow-up WP: none
