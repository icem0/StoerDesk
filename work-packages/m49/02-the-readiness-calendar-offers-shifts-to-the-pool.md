# WP-M49-02: the readiness calendar offers shifts to the pool and shows them (UI)

format: ctx-256k
status: open
depends-on: WP-M49-01
phase: 49
milestone: m49
context-budget: 60k tokens
spec: specs/04-oncall.md §4a.3, §4a.8
spec-lines: 60
changed-lines: 500

files-read:

- PLAN.md §3.1, §17
- docs/DECISIONS/0070-a-shift-is-offered-to-its-pool.md
- apps/web/src/admin/oncall-page.tsx
- apps/web/src/features/oncall/my-shifts-page.tsx
- apps/api/src/notifications/events.ts

files-write:

- apps/web/src/admin/oncall-page.tsx
- apps/web/src/features/oncall/my-shifts-page.tsx
- apps/web/src/i18n/locales/de/common.json
- apps/web/src/i18n/locales/en/common.json
- apps/api/src/oncall/offers.ts
- apps/web/src/features/oncall/**tests**/offer-shift.test.tsx

interfaces:

- button „Dem Pool anbieten“ (`oncall.offer`), „Übernehmen“ (pool member)

## Task

1. State badge `OFFERED` in the calendar; button „Dem Pool anbieten“ / „Angebot
   zurückziehen“ only with `oncall.offer`.
2. „Offene Schichten“ list for pool members with „Übernehmen“; `409` shows the text
   of `oncall_shift_taken`.
3. Inbox task for every pool member when a shift is offered (ADR-0067 target rule).
4. Texts de/en, test.

## Non-goals

- No change of the contract of WP-M49-01.

## Acceptance

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run test:run
npm run i18n:check
npm run wp:check
```

## Handoff

- Follow-up WP: none
