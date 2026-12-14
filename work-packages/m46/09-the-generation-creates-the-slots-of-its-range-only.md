# WP-M46-09: the generation creates the slots of its range only

format: ctx-256k
status: done
depends-on: WP-M46-08
phase: 46
milestone: m46
context-budget: 55k tokens
spec: specs/04-oncall.md §4a.1, §4a.2, §4a.3.1, §4a.3.3, §4a.8
spec-lines: 120
changed-lines: 420

files-read:

- PLAN.md §3, §17, §18
- packages/shared/src/oncall.ts (`generateOncallSlots`, `generateOncallBlockSlots`)
- packages/shared/src/schemas/oncall.ts (`generateShiftsRequestSchema`)
- apps/api/src/oncall/service.ts (`generateShifts`, `requirePool`)
- apps/api/src/oncall/routes.ts (`POST /shifts/generate`, `MAX_RANGE_DAYS`)
- apps/web/src/features/oncall/planning-section.tsx (the caller)

files-write:

- packages/shared/src/oncall.ts
- packages/shared/src/schemas/oncall.ts
- apps/api/src/oncall/service.ts
- apps/api/src/oncall/routes.ts
- packages/shared/src/i18n/server.de.json
- packages/shared/src/i18n/server.en.json
- apps/web/src/i18n/locales/de/oncall.json
- apps/web/src/i18n/locales/en/oncall.json
- packages/shared/src/**tests**/oncall.test.ts
- apps/api/src/oncall/**tests**/service.integration.spec.ts
- apps/api/src/oncall/**tests**/block-generation.integration.spec.ts

interfaces:

- `generateOncallSlots` emits the slots of a **fixed cadence**: slot `k`
  starts at the local `startTime` of the anchor day plus `k * durationDays`
  local days; the anchor is the first `weekStartWeekday` on or after
  2024-01-01 in `Europe/Berlin`. A slot belongs to `[from, to)` when its start
  does — two generations of neighbouring ranges never overlap
- `generateOncallBlockSlots` emits a block slot only when its **start** lies
  in `[from, to)` (the rule of the shift list, `routes.ts`)
- `generateShifts` returns `{ created, skipped, overlapping }`; a slot that
  overlaps an existing shift of the same pool is not inserted and counted in
  `overlapping`
- `POST /api/v1/oncall/shifts/generate` answers `422 oncall_range_invalid`
  for `from >= to` or a range above `MAX_RANGE_DAYS`, and
  `409 oncall_pool_inactive` for an inactive pool

## Task

The review of the readiness planning on 2026-11-27 found three ways the
generation creates shifts the office did not ask for.

**The continuous plan overlaps itself.** Every generation starts again at the
next `weekStartWeekday` after `from`. With `oncall.duration_days = 14` the
generation of two consecutive weeks yields 30.11.–14.12. **and**
07.12.–21.12.; with 3 days the Sunday slot of one week (06.12.–09.12.)
overlaps the Monday slot of the next (07.12.–10.12.). Only 1 and 7 are
free of overlaps, the setting allows 1–28. The unique index
`(pool_id, starts_at)` does not catch it because the starts differ.

**A block generation from the middle of a week creates an invisible
shift.** The planning sends the chosen date as `from`. From a Wednesday the
block generator emits the block Monday to Thursday of that week (it filters
on `endsAt > from`), whose start lies before `from` — possibly in the past.
The shift list filters on `startsAt >= from`, so the table does not show
it: the feedback says „2 Schichten erzeugt“, the table shows one.

**The generation has no bounds.** No check of `from < to`, no maximum range
(the list has `MAX_RANGE_DAYS`), and an inactive pool generates as well —
§4a.2 says an inactive pool offers no new slots.

1. `oncall.ts`: the fixed cadence of `generateOncallSlots` and the start
   rule of `generateOncallBlockSlots`; the DST examples of §4a.3.1 stay
   valid. Update the JSDoc.
2. `service.ts`: `requirePool` returns `active`; `generateShifts` refuses an
   inactive pool, reads the shifts of the pool that overlap `[min start,
   max end]` of the slots and skips every overlapping slot.
3. `routes.ts` + `schemas/oncall.ts`: the range check before the service, the
   new field `overlapping` in `generateShiftsResponseSchema`.
4. Server i18n for the two codes; the planning feedback
   `admin.grid.generated` names the overlapping slots
   („… {{overlapping}} überschneiden eine bestehende Schicht“).
5. Tests: two consecutive weeks with 14 and with 3 days give contiguous,
   non-overlapping slots; the block generation from a Wednesday creates
   nothing that starts before Wednesday; an inactive pool answers `409`; an
   overlapping slot is counted and not inserted.

## Non-goals

- Shifts that overlap today are not changed or deleted.
- No change of the planning layout (WP-M46-11, WP-M46-12).
- Generating a past week stays possible (the office may document a past
  duty); the planning warns about it in WP-M46-12.

## Acceptance

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run test:run
npm run i18n:check
npm run wp:check
```

Expected: all green; the 14-day and the Wednesday cases fail before the
change. The integration tests need the database — without it the gate is
reported as unverified (`PLAN.md` §18).

## Handoff

- Files changed: `packages/shared/src/oncall.ts`, `schemas/oncall.ts`, `oncall/service.ts`, `oncall/routes.ts`, `planning-section.tsx` (passes `overlapping` and knows the two codes), de/en `oncall.json` + shared and api tests.
- Interfaces added: fixed cadence of `generateOncallSlots`; start rule of `generateOncallBlockSlots` and `generateOncallWeekSlots`; `overlapping` in the generate answer; codes `oncall_range_invalid`, `oncall_pool_inactive` (translated in the web locale, where every oncall code lives; the server locale has none).
- Deviation: the overlap skip applies to the continuous plan only. ADR-0080 / WP-M53-13 (written after this package) adds the weekly shift of a pool next to a shift of the older plan on purpose, and its test stays green.
- Verified: shared (324), api oncall (228), web oncall (60) tests against Postgres 16.
- Follow-up WP: none
- Open question (if any): none
