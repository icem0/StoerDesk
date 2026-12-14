# WP-M46-11: the planning asks before it deletes and keeps what was published

format: ctx-256k
status: done
depends-on: WP-M46-10
phase: 46
milestone: m46
context-budget: 45k tokens
spec: specs/04-oncall.md §4a.3; specs/13-ui.md
spec-lines: 120
changed-lines: 460

files-read:

- PLAN.md §3, §3.1, §17, §18
- apps/web/src/features/oncall/planning-section.tsx
- apps/web/src/features/oncall/my-shifts-page.tsx (the host of the section)
- apps/web/src/features/oncall/shift-admin-actions.tsx (the dialogs of the readiness)
- apps/web/src/i18n/locales/de/oncall.json

files-write:

- apps/web/src/features/oncall/planning-section.tsx
- apps/web/src/i18n/locales/de/oncall.json
- apps/web/src/i18n/locales/en/oncall.json
- apps/web/src/features/oncall/**tests**/my-shifts-page.test.tsx
- apps/web/src/features/oncall/**tests**/planning-section.test.tsx

interfaces:

- no API change; the section keeps its props

## Task

The review of the readiness planning on 2026-11-27 found these handling
problems in the planning section of „Meine Bereitschaft“:

1. **Delete without a question.** One click on „Löschen“ deletes a shift —
   also a confirmed one of the future — and tells the technician that the
   duty is gone. Open a confirmation dialog that names the period, the
   technician and, for a shift with a technician, that he is notified;
   „Löschen“ and „Abbrechen“; focus on „Abbrechen“.
2. **A reassignment unpublishes silently.** A new technician on a `PLANNED`
   shift sends no `publish`, so the server makes it `DRAFT` again. Send
   `publish: true` for a shift that was `PLANNED` already; a `DRAFT` stays a
   draft.
3. **No bulk publication.** Every draft is published row by row. Add
   „Alle Entwürfe veröffentlichen ({{count}})“ above the table; it publishes
   the drafts of the shown week one after the other and reports the result.
4. **„Alle Pools“ offers no technician.** With the empty pool the member
   query is disabled, the select offers „Nicht zugewiesen“ only — a slip
   removes the technician. Load the members of the pool of each row, or
   disable the select with the hint „Pool wählen, um zuzuweisen“.
5. **The week field takes any day.** The date input is labelled „Woche“ but
   a Thursday makes the week Thursday to Wednesday. Snap a chosen date to the
   configured week start and show the range („KW 49 · 30.11.–06.12.“).
6. **The week starts a day early after midnight.** `localIsoDate` reads
   `getUTC*` of the result of `toZonedTime`; in a browser in Germany the
   first one or two hours of a Monday give the previous week. Format the
   Berlin date with `Intl.DateTimeFormat(…, { timeZone })` instead.
7. **Stale messages.** The success text stays after a change of week or
   pool, and `generate.error ?? update.error ?? remove.error` shows an old
   error of the generation after a successful assignment. Reset the feedback
   on a change of week or pool and show the error of the last action only.

Tests for each of the seven points.

## Non-goals

- The pattern of a block shift and the double-booking warning (WP-M46-12).
- The rules of the server (WP-M46-10).
- No change of the readiness calendar.

## Acceptance

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run test:run
npm run i18n:check
npm run wp:check
```

Expected: all green.

## Handoff

- Files changed: `planning-section.tsx`, de/en `oncall.json`, `planning-section.test.tsx` (seven new tests; `my-shifts-page.test.tsx` needed no change).
- Interfaces added: none on the API; i18n `admin.grid.weekLabel`, `publishAll`, `publishedAll`, `choosePoolToAssign`, `deleteTitle`, `deleteQuestion`, `deleteNotifies`, `deleteCancel`.
- Verified: web oncall tests (67), the planning tests three times in a row.
- Follow-up WP: none
- Open question (if any): none
