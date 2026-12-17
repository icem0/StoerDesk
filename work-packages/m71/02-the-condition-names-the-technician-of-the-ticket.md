# WP-M71-02: the condition names the technician of the ticket

format: ctx-256k
status: done
depends-on: WP-M71-01
phase: 71
context-budget: 44k tokens
spec: specs/20-location-sharing.md §20.3
spec-lines: 40
changed-lines: 589

files-read:

- PLAN.md §3, §6, §17
- specs/20-location-sharing.md
- specs/07-escalation.md §7.4
- docs/DECISIONS/0089-the-colleague-shares-his-position-only-when-he-agrees.md
- docs/DECISIONS/0073-a-stage-is-entered-through-its-button.md
- packages/shared/src/schemas/escalation-config.ts
- apps/api/src/tickets/escalation.ts
- apps/api/src/escalation/stage-entry.ts
- apps/api/src/tickets/detail.ts
- apps/api/src/tickets/workflow-routes.ts
- apps/web/src/admin/escalation-condition-builder.tsx

files-write:

- packages/shared/src/schemas/escalation-config.ts
- apps/api/src/tickets/escalation.ts
- apps/api/src/escalation/stage-entry.ts
- apps/api/src/tickets/detail.ts
- apps/api/src/tickets/workflow-routes.ts
- apps/web/src/admin/escalation-condition-builder.tsx
- apps/web/src/i18n/locales/de/settings.json
- apps/web/src/i18n/locales/en/settings.json
- apps/api/src/escalation/**tests**/assigned-to-me.integration.spec.ts
- apps/web/src/admin/**tests**/escalation-condition-builder.test.tsx

interfaces:

- the condition leaf `assignedToMe` in `escalationConditionLeafSchema`
- the fact `assignedUserId` in `EscalationFacts`
- `factsFor(input)` — the facts with the reader as one option of the parameters
- `visibleStages(database, ticketId, now, userId)` — the buttons of the reader
- `prepareStageEntry(database, ticketId, events, now, values, userId)` — the press of the reader

## Task

The action of WP-M71-01 is free to configure for everybody; **who sees the
button is a condition**. The condition of a rule of a stage is its display
condition (ADR-0073): the button stands for the reader whose condition holds,
and the server refuses the press of everybody else (`stage_not_available`).
This package builds the leaf „Zugewiesener Techniker = angemeldeter Benutzer“
(§20.3).

1. **The leaf** (`packages/shared/src/schemas/escalation-config.ts`):
   `assignedToMe` joins the leaves of §7.4 with the boolean operators `eq` and
   `ne`, and `EscalationFacts` gains `assignedUserId`. The evaluator matches
   the leaf against the fact; **without the fact the leaf never matches** —
   the minute scan of the escalation knows no reader and fires nothing.
2. **The fact** (`apps/api/src/tickets/escalation.ts`): `factsFor` carries the
   technician of the ticket (`tickets.assigned_user_id`) next to the boolean
   `assigned`. The parameters of the function grow past the readable limit —
   turn them into one options object and adapt the callers.
3. **The plumbing of the reader** (`apps/api/src/escalation/stage-entry.ts`):
   `readFacts`, `visibleStages`, `visibleStageKeys`, `prepareStageEntry` and
   `withStageEntry` take the id of the signed-in user and hand it to the
   facts. The press of the stage is checked against the reader, the button of
   the stage is computed for the reader.
4. **The routes** (`apps/api/src/tickets/detail.ts`,
   `apps/api/src/tickets/workflow-routes.ts`): the ticket detail answers the
   stages of the **signed-in** user (the button „Standort freigeben“ stands
   for the technician of the ticket and for nobody else), and the press of a
   stage carries the id of the user into the check.
5. **The administration** (`apps/web/src/admin/escalation-condition-builder.tsx`):
   the leaf is offered like every other field of §7.4, with its name per
   language in the namespace `admin` (de/en).
6. **The tests**: the leaf matches the signed-in technician of the ticket and
   never matches another reader; the button of the stage stands for the
   technician only; the press of another reader is refused with
   `stage_not_available`; the scan of the escalation fires nothing.

## Non-goals

- No action, no table, no request — WP-M71-01.
- No answer of the colleague, no map — the packages WP-M71-03 and WP-M71-04.
- No new target kind, no new kind of condition tree.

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

- Files changed: the shared contract, the facts of the escalation, the entry
  into a stage, the detail answer, the routes of the workflow, the condition
  builder, the texts of the namespace `settings` (de/en), the tests.
- Interfaces added: the leaf `assignedToMe` (the operators `eq` and `ne`), the
  fact `assignedUserId`, the options object of `factsFor`, the parameter
  `userId` of `visibleStages`, `visibleStageKeys`, `prepareStageEntry`,
  `fireStageEntry` and `withStageEntry`, the parameter `userId` of
  `getTicketDetail`.
- Verified: the commands of the acceptance — `npm run typecheck --workspaces
  --if-present`, `npm run lint`, `npm run test:run`, `npm run i18n:check` and
  `npm run wp:check`. The new test fails before the change (the leaf is
  unknown, the stage is refused with `stage_not_available`) and passes after
  it.
- Follow-up WP: WP-M71-03 (the answer of the colleague), WP-M71-04 (the map),
  WP-M71-05 (the public view), WP-M71-06 (the deadline), WP-M71-07 (the
  position in the comment) — every file exists in this commit.
- Deviation: the texts of the field live in the namespace `settings`
  (`admin.escalation.condition.fields.assignedToMe`) beside the names of the
  other fields of §7.4 — the namespace `admin` of the file list of this
  package does not exist in the repository.
- Open question: none.
