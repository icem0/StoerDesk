# WP-M46-10: a staffed shift always names its technician

format: ctx-256k
status: done
depends-on: —
phase: 46
milestone: m46
context-budget: 60k tokens
spec: specs/04-oncall.md §4a.3, §4a.4, §4a.6; ADR-0058
spec-lines: 160
changed-lines: 480

files-read:

- PLAN.md §3, §17, §18
- docs/DECISIONS/0058-a-shift-that-has-not-started-is-released-by-the-admin.md
- packages/shared/src/schemas/oncall.ts (`createShiftRequestSchema`, `updateShiftRequestSchema`)
- apps/api/src/oncall/service.ts (`createShift`, `updateShift`, `deleteShift`)
- apps/api/src/oncall/coupling.ts (`resolveOnCallPerson`)
- apps/api/src/oncall/routes.ts (shift routes)
- apps/web/src/features/oncall/planning-section.tsx (technician select)

files-write:

- apps/api/src/oncall/service.ts
- apps/api/src/oncall/coupling.ts
- apps/api/src/oncall/routes.ts
- apps/web/src/features/oncall/planning-section.tsx
- packages/shared/src/i18n/server.de.json
- packages/shared/src/i18n/server.en.json
- apps/web/src/i18n/locales/de/oncall.json
- apps/web/src/i18n/locales/en/oncall.json
- apps/api/src/oncall/**tests**/service.integration.spec.ts
- apps/api/src/oncall/**tests**/coupling.integration.spec.ts
- apps/api/src/oncall/**tests**/release-notifications.integration.spec.ts
- apps/web/src/features/oncall/**tests**/my-shifts-page.test.tsx

interfaces:

- `updateShift` transitions (§4a.3), the rest unchanged:
  - `userId: null` → `UNFILLED`, technician removed; for a `CONFIRMED` or
    `SWAP_REQUESTED` shift it is the release of ADR-0058 (`oncall.released`)
  - `publish: true` needs a technician: a shift without one answers
    `409 oncall_shift_unassigned`
  - `publish: true` on a `DECLINED` shift without a **new** `userId` answers
    `409 oncall_shift_invalid_transition` — the declining technician never
    gets the shift back silently
  - a handover to the current technician is a no-op, not a reset to `PLANNED`
- `createShift` answers `422 oncall_shift_range_invalid` for
  `endsAt <= startsAt` and `409 oncall_shift_exists` for a second shift with
  the same `(pool_id, starts_at)` instead of a `500`
- `resolveOnCallPerson` counts a staffed state only with `user_id IS NOT
  NULL`; a staffed shift without a technician is `unstaffed`
- `deleteShift` sends `oncall.released` only for `DRAFT`, `PLANNED`,
  `CONFIRMED` and `SWAP_REQUESTED` — not to the technician who declined

## Task

The review of the readiness planning on 2026-11-27 found that a published or
confirmed shift can lose its technician, and that the ticket coupling then
offers a ticket to **nobody** without a warning:

- „Veröffentlichen“ on an `UNFILLED` shift (`publish: true`, no `userId`)
  gives `PLANNED` with `user_id = NULL` — `UNFILLED` is in
  `CREATABLE_STATES`, `PLANNED` in `UPDATABLE_TO`.
- „Nicht zugewiesen“ in the technician select of the planning sends
  `userId: null`: the shift becomes `DRAFT` without technician; on a
  confirmed shift the planning adds `publish: true`, the result is `PLANNED`
  without technician.
- `ON DELETE SET NULL` of `oncall_shifts.user_id` leaves a confirmed shift
  without technician when a user is deleted.
- `resolveOnCallPerson` returns `kind: 'planned' | 'confirmed'` with
  `userId: undefined` for such a shift; `offerTicket` sets
  `offered_to_user_id = NULL` but treats the ticket as staffed, so neither
  the technician nor the „unbesetzt“ warning reaches anyone.

Two smaller rules of the same service:

- `publish: true` on a `DECLINED` shift gives it back to the technician who
  declined (`PLANNED`, `declined_at` cleared).
- `deleteShift` enqueues „your duty is gone“ for every technician of the
  row, also the one who declined it himself.

1. `service.ts`: the transitions of the interfaces; `createShift` checks the
   range and maps the unique violation to `409`.
2. `coupling.ts`: `isNotNull(oncallShifts.userId)` in the staffed query, a
   test for the `SET NULL` case.
3. `routes.ts`: nothing but the mapping of the new codes if the error
   handler needs it.
4. `planning-section.tsx`: „Nicht zugewiesen“ never sends `publish`; for a
   confirmed shift the option reads „Freigeben (nicht zugewiesen)“; the new
   codes are in `handledErrorCodes` with German and English texts.
5. Tests for every transition above, the coupling case and the release
   rule.

## Non-goals

- The delete confirmation and the other planning changes (WP-M46-11).
- No change of the swap service.
- No migration of shifts that are already staffed without a technician; the
  Handoff names the query that finds them
  (`state IN ('PLANNED','CONFIRMED','SWAP_REQUESTED') AND user_id IS NULL`).

## Acceptance

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run test:run
npm run i18n:check
npm run wp:check
```

Expected: all green; the publish-without-technician and the coupling cases
fail before the change. The integration tests need the database — without
it the gate is reported as unverified (`PLAN.md` §18).

## Handoff

- Files changed: `oncall/service.ts`, `oncall/coupling.ts`, `planning-section.tsx`, de/en `oncall.json`, `routes.integration.spec.ts`.
- Interfaces added: codes `oncall_shift_unassigned`, `oncall_shift_range_invalid`; `UNFILLED` is a target of `updateShift`.
- Deviation: `409 oncall_shift_exists` is not added. Parallel shifts (WP-M53-09, written later) made the unique key `(pool_id, starts_at, ends_at, slot)` and `createShift` takes the next free slot, so a second shift of the same start is wanted now.
- Existing data: `SELECT id FROM oncall_shifts WHERE state IN ('PLANNED','CONFIRMED','SWAP_REQUESTED') AND user_id IS NULL` finds the staffed shifts without technician; the coupling now treats them as unstaffed.
- Verified: api oncall, tickets, notifications tests and web oncall tests against Postgres 16.
- Follow-up WP: none
- Open question (if any): none
