# WP-M63-03: the stage asks the fields of its rule — the runtime

format: ctx-256k
status: done
depends-on: WP-M63-02
phase: 63
milestone: m63
context-budget: 55k tokens
spec: specs/07-escalation.md §7.10
spec-lines: 40
changed-lines: 520

files-read:

- PLAN.md §16, §17
- specs/07-escalation.md §7.5, §7.7, §7.10
- packages/shared/src/schemas/escalation-config.ts
- packages/shared/src/schemas/ticket.ts
- apps/api/src/escalation/stage-entry.ts
- apps/api/src/escalation/actions.ts
- apps/api/src/tickets/detail.ts
- apps/api/src/tickets/workflow-routes.ts
- apps/web/src/features/tickets/ticket-detail-page.tsx
- apps/web/src/features/tickets/__tests__/ticket-detail-escalation.test.tsx

files-write:

- packages/shared/src/schemas/escalation-config.ts
- packages/shared/src/schemas/ticket.ts
- apps/api/src/escalation/stage-entry.ts
- apps/api/src/escalation/actions.ts
- apps/api/src/tickets/detail.ts
- apps/api/src/tickets/workflow-routes.ts
- apps/web/src/features/tickets/ticket-detail-page.tsx
- apps/web/src/i18n/locales/de/ticket.json
- apps/web/src/i18n/locales/en/ticket.json
- specs/07-escalation.md

interfaces:

- `visibleStages(database, ticketId): Promise<Map<string, StageField[]>>`
- `prepareStageEntry(database, ticketId, events, now?, values?)`
- `withStageEntry(database, ticketId, events, write, values?)`
- `stageFieldsBodySchema` (the body of a press: `{ fields }`)
- `ticketDetailResponseSchema.availableStages[].fields`

## Task

The action „Text erfassen“ exists (WP-M63-02) — now the runtime: the button of
the stage asks the field, the press carries the value, and the history carries
it as „Auftragsnummer: 0815“. The hardcoded input of the work order goes.

1. `packages/shared/src/schemas/escalation-config.ts`: the body of a press
   (`stageFieldsBodySchema`) takes the values of the fields — at most ten, each
   with the key of its action and the text.
2. `packages/shared/src/schemas/ticket.ts`: the detail answer carries the
   fields of every reachable stage (the key, the name per language and the flag
   _Pflichtfeld_).
3. `apps/api/src/escalation/stage-entry.ts`: `visibleStages` reads the actions
   `capture_text` of the matching rules and returns the fields per stage;
   `prepareStageEntry` refuses the press when a required field is empty
   (`400 field_required`) and `withStageEntry` carries the values to the write.
4. `apps/api/src/escalation/actions.ts`: the dispatcher writes one entry per
   field into the history — the name of the field, a colon and the value — with
   the office member who pressed the button as the author. A firing without a
   press (the minute scan) has no value and writes nothing.
5. `apps/api/src/tickets/detail.ts`: the reachable stages carry their fields.
6. `apps/api/src/tickets/workflow-routes.ts`: every workflow route takes the
   values of the fields; the body is strict — a press that carries something
   else answers `400 invalid_request` instead of entering the stage with the
   values lost. The work order of the office has no free text any more (the
   external API keeps its own text).
7. `apps/web/src/features/tickets/ticket-detail-page.tsx`: the button of the
   stage opens the panel with the fields of the stage above the fields of the
   workflow event; the press sends the values; a required field that is empty
   refuses the press and the panel stays open. The hardcoded input of the work
   order (`workOrderText`) is gone.
8. `de`/`en` of `ticket.json`: the message of the empty required field; the
   text of the work order falls out of the file.
9. `specs/07-escalation.md` §7.10: the fields of the stage in the ticket view.

## Non-goals

- No default action: a fresh installation asks nothing until the office adds
  the action to a stage.
- The forms of the workflow events (the target of the assignment, the result of
  the acknowledgement, the reason of a cancellation) stay as they are — they are
  the meaning of their event, not a field of the stage.
- The external API keeps the free text of the work order
  (`tickets/external.ts`, the column `tickets.work_order_text`).

## Acceptance

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run wp:check
npm run i18n:check
npx vitest run apps/api/src/escalation/__tests__/capture-text-action.integration.spec.ts
npx vitest run apps/web/src/features/tickets/__tests__/ticket-detail-escalation.test.tsx
npx vitest run apps/api/src/escalation/__tests__/stage-chain-exit.integration.spec.ts
```

Expected result: all green; the new cases fail before the change and pass
after it.

## Handoff

- Files changed: the contract of the press and of the detail answer, the entry
  into the stage, the dispatcher, the detail route, the workflow routes, the
  ticket view, both locales of the ticket view and §7.10 of the spec.
- Interfaces added: `visibleStages`, `stageFieldsBodySchema` and the fields of
  the stages in the detail answer.
- Verified: typecheck, lint, the i18n check, the work-package check, the new
  API test (3 cases), the ticket view (13 cases) and the exit criterion of the
  stage chain.
- The contract test of the work order (`workflow-work-order.integration.spec.ts`)
  follows the new contract: the office route takes the fields of the stage, the
  free text belongs to the external API (`tickets/external.ts`).
- Follow-up WP: none.
- Open question (if any): the ⓘ of the new action in the editor — a remark of
  WP-M63-02, not work of its own.
