# WP-M46-12: the planning shows the pattern and the double booking

format: ctx-256k
status: done
depends-on: WP-M46-11
phase: 46
milestone: m46
context-budget: 50k tokens
spec: specs/04-oncall.md §4a.3, §4a.3.3
spec-lines: 100
changed-lines: 380

files-read:

- PLAN.md §3, §3.1, §17, §18
- packages/shared/src/schemas/oncall.ts (`oncallShiftSchema`)
- apps/api/src/oncall/routes.ts (`shiftRow`, `GET /shifts`)
- apps/web/src/features/oncall/planning-section.tsx
- apps/web/src/features/oncall/readiness-calendar.tsx

files-write:

- packages/shared/src/schemas/oncall.ts
- apps/api/src/oncall/routes.ts
- apps/web/src/features/oncall/planning-section.tsx
- apps/web/src/i18n/locales/de/oncall.json
- apps/web/src/i18n/locales/en/oncall.json
- apps/api/src/oncall/**tests**/routes.integration.spec.ts
- apps/web/src/features/oncall/**tests**/planning-section.test.tsx

interfaces:

- `oncallShiftSchema` gains `pattern: { weekdays: number[]; dailyStart:
  string; dailyEnd: string } | null` (`parseOncallPattern` of the stored
  columns); every reader of the shift list gets it, nobody must read it

## Task

The review of the readiness planning on 2026-11-27 found that the planning
table hides what a shift means and lets the admin book one technician twice:

1. **The pattern is invisible.** A block shift Monday to Thursday
   07:00–17:00 reads „Mo 07:00 → Do 17:00“ and looks like a duty around the
   clock. The shift list answers the pattern; the table shows a second line
   „Mo–Do, täglich 07:00–17:00“. A shift without a pattern shows nothing
   more.
2. **Double booking.** Nothing warns when the chosen technician already has
   a staffed shift (`DRAFT`, `PLANNED`, `CONFIRMED`, `SWAP_REQUESTED`) of
   another pool that overlaps the duty — pattern aware, with
   `isCoveredByPattern`-style overlap of the daily windows. The section
   loads the shifts of all pools of the week once and marks the option and
   the row with „Bereits eingeteilt in {{pool}}“; the assignment stays
   possible.
3. **A shift of the past.** An assignment to a shift that has already ended
   shows the hint „Die Schicht liegt in der Vergangenheit“ next to the
   select.
4. **The calendar hint is broken German.** `de/oncall.json` `calendar.hint`
   reads „Das aktuelle und das kommende Monat …“, „Der jetrige Tag is
   specially marked.“ Correct it to „Der aktuelle und der kommende Monat mit
   allen Schichten. Die Farbe eines Tages zeigt den Status der Schicht. Der
   heutige Tag ist hervorgehoben. Die Zeiten gelten in Europe/Berlin.“

Tests: the route answers the pattern of a block shift and `null` for a
continuous one; the table renders the pattern line; the overlap warning
appears for an overlapping shift of another pool and not for a block whose
daily windows do not meet.

## Non-goals

- No server-side refusal of a double booking — the office may want a
  technician in two pools on purpose.
- No change of the readiness calendar layout.

## Acceptance

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run test:run
npm run i18n:check
npm run wp:check
```

Expected: all green. The integration test needs the database — without it
the gate is reported as unverified (`PLAN.md` §18).

## Handoff

Done. Shift list (GET /oncall/shifts) now returns `patterns` (array of {weekdays, dailyStart, dailyEnd}); continuous shifts return []. Deviation from the spec: an array instead of a single `pattern | null`, because ADR-0080 weekly shifts can have several blocks. Planning grid shows the pattern line (`planning-pattern`), a double-booking warning per row (`planning-double-booking`, pattern aware, compares against shifts of all pools in DRAFT/PLANNED/CONFIRMED/SWAP_REQUESTED), marks select options of technicians already booked elsewhere, and shows a hint for shifts in the past (`planning-past`). Tests: routes.integration.spec (patterns), planning-section.test.tsx (pattern line, overlap warning, no warning for night windows).
