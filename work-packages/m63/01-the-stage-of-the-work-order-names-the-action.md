# WP-M63-01: the stage of the work order names the action

format: ctx-256k
status: done
depends-on: WP-M14-116, WP-M62-01
phase: 63
milestone: m63
context-budget: 20k tokens
spec: specs/07-escalation.md §7.10
spec-lines: 14
changed-lines: 90

files-read:

- PLAN.md §16, §17
- specs/07-escalation.md §7.10
- packages/shared/src/schemas/escalation-config.ts
- apps/api/src/db/migrations/0086_one_assign_action.sql
- apps/api/src/db/__tests__/escalation-stage-new.integration.spec.ts
- apps/web/src/features/tickets/ticket-detail-page.tsx

files-write:

- packages/shared/src/schemas/escalation-config.ts
- packages/shared/src/__tests__/escalation-config.test.ts
- apps/api/src/db/migrations/0097_escalation_work_order_name.sql
- apps/api/src/db/migrations/meta/_journal.json
- apps/api/src/db/__tests__/escalation-work-order-name.integration.spec.ts
- docs/repo-map/api-db.md
- work-packages/README.md
- PLAN.md

interfaces:

- `DEFAULT_WORKFLOW_ESCALATION_STAGES` (the stage `work_order` is named „Auftrag anlegen“)
- migration `0097_escalation_work_order_name.sql`

## Task

The ticket view shows one button per reachable workflow stage, and the button
carries the name of its stage (§7.10). The stage of the work order was named
„Auftrag angelegt“ — a state. The office reads the button as an action, so the
button has to read „Auftrag anlegen“.

1. `packages/shared/src/schemas/escalation-config.ts`: the default chain names
   the stage `work_order` „Auftrag anlegen“/`Create work order`. The button of
   the stage follows the name — the ticket view reads the name of the stage out
   of `availableStages` and needs no change.
2. `apps/api/src/db/migrations/0097_escalation_work_order_name.sql`: an
   installed stage that still carries the former default gets the new names. A
   stage the office renamed keeps its name — the administration owns the names
   (§7.11). The journal of the migrations names the file.
3. `apps/api/src/db/__tests__/escalation-work-order-name.integration.spec.ts`:
   the migration renames the former default and keeps a name the office chose.
4. `packages/shared/src/__tests__/escalation-config.test.ts`: the default chain
   names the stage of the work order as the action.

## Non-goals

- No other stage is renamed: „Prüfung“, „Angenommen“ and „Quittiert“ keep their
  names until the owner asks for them.
- No change of the status `WORK_ORDER_CREATED` — the status of the ticket is a
  state and stays „Auftrag angelegt“.
- No change of the ticket view: the button already carries the name of its
  stage.

## Acceptance

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run wp:check
npm run i18n:check
npx vitest run --project api packages/shared
```

Expected result: all green; the migration test fails before step 2 and passes
after it.

## Handoff

- Files changed: the default chain of the shared contract, the migration
  `0097`, its test, the test of the shared contract and the module table of the
  database.
- Interfaces added: none — the name of the stage is data of the installation.
- Verified: typecheck, lint, the work-package check and the two tests.
- Follow-up WP: WP-M63-02 (the action „Text erfassen“ in the contract and in
  the administration) and WP-M63-03 (the button of the stage asks the fields
  and the history carries the value) — the files exist in this commit.
- Open question (if any): none.
