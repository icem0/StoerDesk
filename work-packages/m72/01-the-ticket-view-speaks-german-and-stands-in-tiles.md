# WP-M72-01: the ticket view speaks German and stands in tiles

format: ctx-256k
status: done
depends-on: —
phase: 72
context-budget: 42k tokens
spec: specs/13-ui.md §14.2, §14.7, PLAN.md §14
spec-lines: 60
changed-lines: 260

files-read:

- PLAN.md §14, §16, §17
- specs/13-ui.md §14.2, §14.7
- apps/web/src/features/tickets/ticket-detail-page.tsx
- apps/web/src/features/tickets/ticket-detail-helpers.ts
- apps/web/src/i18n/locales/de/ticket.json
- apps/web/src/i18n/locales/en/ticket.json
- apps/api/src/oncall/coupling.ts
- packages/shared/src/schemas/ticket.ts
- docs/repo-map/web.md

files-write:

- apps/web/src/components/detail-tile.tsx
- apps/web/src/features/tickets/ticket-detail-page.tsx
- apps/web/src/features/tickets/ticket-detail-helpers.ts
- apps/web/src/i18n/locales/de/ticket.json
- apps/web/src/i18n/locales/en/ticket.json
- apps/web/src/features/tickets/__tests__/ticket-detail-history.test.tsx

interfaces:

- `DetailTile({ label, actions?, children, className?, bodyClassName?, testId? })` — the tile of a section of the ticket view
- `HISTORY_REASON_KEYS`, `isHistoryReasonKey(reason)` — the machine reasons of the history
- the texts `status.events.offer_escalated` and `detail.reasons.oncall_timeout` (de/en)

## Task

The owner looked at the history of a ticket and read three lines where two
should have been German: `offer_escalated`, `System`, `oncall_timeout`. The
first is the event type of the offer of the readiness that ran out, the last is
the reason the workflow wrote into its payload — both are machine keys that
reached the office untranslated. The owner asked for the localization to be
checked and improved, and for the view to be homogeneous: every part of the
ticket stands in a tile, the description, the reported faults and the history
included.

1. **The texts** (`apps/web/src/i18n/locales/{de,en}/ticket.json`): the event
   type `offer_escalated` gets its name in `status.events`, the reason
   `oncall_timeout` gets its text in `detail.reasons`. The German locale stays
   German and differs from the English one (the rule of `i18n:check`).
2. **The history names the event and the reason** (`ticket-detail-page.tsx`):
   the name of the event type falls back to the key instead of an empty
   result, and a machine reason gets its text — the free text of a colleague
   (the reason of a refusal) stays as it was written. The list of the machine
   reasons stands in `ticket-detail-helpers.ts` (`HISTORY_REASON_KEYS`), so the
   place that decides is one place.
3. **The tile** (`apps/web/src/components/detail-tile.tsx`): the frame with the
   name of its content in the header row and the content below it — the style
   the object row and the row of the people of a report already carry. A tile
   takes the name of its content, an optional control of the header row (the
   switch of the internal entries of the history) and its content.
4. **The view** (`ticket-detail-page.tsx`): the title, the description, the
   reported faults, the photos, the information about an object without one
   and the history stand in such a tile. The list of the history keeps its
   `data-testid` and its classes — the E2E test of the workflow reads them.
5. **The tests** (`__tests__/ticket-detail-history.test.tsx`): the history
   names the escalated offer of the readiness in German and never shows a
   machine key; the free text of a colleague stays as it was written; the
   description, the reported faults and the history stand in a tile.

## Non-goals

- No new event type, no change of the workflow, no new payload field — the
  keys of the history are the ones the API writes today.
- No translation of a free text of a colleague and no list of the reasons in
  the administration — the machine reasons are named in one place of the code.
- No change of the object row, of the row of the people of a report, of the
  timeline and of the section of the escalation — they are tiles already.
- No new component for the tables of fields — the tile is for the parts of
  the view that carry one value.

## Acceptance

Run and report the exact commands:

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run test:run
npm run i18n:check
npm run wp:check
```

Expected result: all green; the new test fails before the change and passes
after it.

## Handoff

- Files changed: the tile `apps/web/src/components/detail-tile.tsx`, the
  ticket detail page, the helpers of the page, the texts of `ticket` (de/en)
  and the test of the history.
- Interfaces added: `DetailTile`, `HISTORY_REASON_KEYS`, `isHistoryReasonKey`,
  the texts `status.events.offer_escalated` and `detail.reasons.oncall_timeout`.
- Verified: the commands of the acceptance.
- Follow-up WP: none — the phase holds one package.
- Open question: none — the machine reason of the history is named in the
  code, a new one joins the list of `HISTORY_REASON_KEYS`.
