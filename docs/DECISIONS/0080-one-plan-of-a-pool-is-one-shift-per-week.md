# ADR-0080: The duty plan of a pool is one shift per week

- Status: accepted, amends ADR-0040 decision 2 and ADR-0044
- Date: 2026-12-03
- Stakeholders: administration of the readiness, office

## Context

ADR-0040 made the **duty block** the unit of the plan: one block is one shift
per week. A pool whose plan has two blocks — the office: Monday to Thursday
07:00–17:00 and Friday 07:00–12:00 — therefore received **two shifts every
week**, one per block. The office reported this as wrong: „Ein Pool hat einen
Schichtplan, und das ist dann eine Schicht — und wenn die Schicht geplant wird,
dann am Stück.“ The office plans one technician for the whole week of the pool,
and that technician confirms once, is swapped once and appears once in the
calendar.

## Decision

1. **The plan of a pool is one shift per week.** The shift runs from the start
   of the first duty window of the week to the end of the last one — in the
   example Monday 07:00 to Friday 12:00 — and carries **every block of the
   plan** as its pattern. A plan with one block creates the same shift as
   before.
2. **The pattern of a shift is a list of blocks** (`oncall_shifts.pattern_blocks`,
   migration `0083`): each entry holds the covered weekdays and the daily
   window. The instant belongs to the duty when it lies in the span of the shift
   and inside **one** of the blocks. A shift of an older version keeps its single
   pattern (`weekdays`, `daily_start`, `daily_end`) and a shift without any
   pattern covers its whole span.
3. **Equal blocks of a plan are one block.** Parallel shifts of the same hours
   (ADR-0078, WP-M53-09) stay possible: the admin creates them by hand
   (`POST /api/v1/oncall/shifts` takes the next free slot) — the plan itself
   never doubles a shift.
4. **The shifts of the older plan are not changed.** The generator creates the
   new weekly shift next to them (§4a.9); the admin deletes the future shifts of
   the old plan before he generates the range again.
5. **The consumers read the list**: the coupling, the reachable duty
   (ADR-0079), the readiness note, the personal iCal feed (one recurring entry
   per block of the shift) and the year report.

## Consequences

- Migration `0083` adds the nullable column `pattern_blocks`.
- A weekly shift covers its whole week in the calendar; the days between two
  blocks that no block covers stay uncovered in the coupling.
