# WP-M65-01: the refusal is a stage of the workflow

format: ctx-256k
status: done
depends-on: WP-M63-03, WP-M64-01
phase: 65
milestone: m65
context-budget: 40k tokens
spec: specs/07-escalation.md §7.10, §7.11
spec-lines: 30
changed-lines: 420

files-read:

- PLAN.md §16, §17
- specs/07-escalation.md §7.10, §7.11, §7.13
- packages/shared/src/schemas/escalation-config.ts
- apps/api/src/db/seed-escalation.ts
- apps/api/src/escalation/stage-entry.ts
- apps/api/src/tickets/workflow-routes.ts
- apps/web/src/features/tickets/ticket-detail-page.tsx
- apps/web/src/admin/escalation-page.tsx

files-write:

- packages/shared/src/schemas/escalation-config.ts
- packages/shared/src/__tests__/escalation-config.test.ts
- apps/api/src/escalation/__tests__/decline-stage.integration.spec.ts
- apps/api/src/db/__tests__/escalation-stage-new.integration.spec.ts
- apps/web/src/features/tickets/ticket-detail-page.tsx
- apps/web/src/features/tickets/__tests__/ticket-detail-escalation.test.tsx
- apps/web/src/admin/escalation-page.tsx
- apps/web/src/admin/__tests__/escalation-stage-create-page.test.tsx
- apps/web/src/admin/__tests__/escalation-stage-tab.test.tsx
- apps/web/src/i18n/locales/de/settings.json
- apps/web/src/i18n/locales/en/settings.json
- specs/07-escalation.md
- work-packages/m65/01-the-refusal-is-a-stage-of-the-workflow.md
- work-packages/README.md
- PLAN.md
- CHANGELOG.md

interfaces:

- `DEFAULT_WORKFLOW_ESCALATION_STAGES` (the stage `decline` „Ablehnen“, reached by `declined`)
- `DEFAULT_WORKFLOW_ESCALATION_RULES` (the rule `decline#1`, status `OFFERED` or `ASSIGNED`)
- `ESCALATION_STAGE_EVENTS` (the workflow actions a stage can name)
- the select „Workflow-Aktion“ of a stage (`data-testid="escalation-stage-event"`)

## Task

The section „Eskalation & Aktionen“ of the ticket view carried a hard-coded
button „Ablehnen“ beside the buttons of the workflow stages: it stood for the
statuses `OFFERED` and `ASSIGNED` whatever the administration configured. The
owner wants only the stages of the workflow there — the refusal becomes a stage
of the default chain and the administration chooses the action of a stage.

1. `packages/shared/src/schemas/escalation-config.ts`: the default chain gets
   the stage `decline` („Ablehnen“/`Decline`, predecessor `assignment`,
   reached by `declined`), the default rules the rule `decline#1` whose
   display condition is the status `OFFERED` or `ASSIGNED` — the statuses of
   the former button. `ESCALATION_STAGE_EVENTS` names the workflow events a
   stage can name as its action.
2. The seed of the escalation fills a missing stage and rule on every start,
   so an installed chain receives the stage and its rule without a migration.
3. `apps/web/src/features/tickets/ticket-detail-page.tsx`: the hard-coded
   entry of the refusal is gone; the button of the stage opens the panel of
   the reason and asks the fields of the stage like every other stage.
4. `apps/web/src/admin/escalation-page.tsx`: the editor of a stage and the form
   of a new stage carry the select „Workflow-Aktion“ — „Keine (nur
   Eskalation)“, „Prüfen“, „Auftrag anlegen“, „Zuweisen“, „Annehmen“,
   „Ablehnen“, „Quittieren“. The select writes `reachedBy` of the stage.
5. Tests: the shared contract, the seed and the route (the button stands only
   for an offered or assigned ticket, the press declines, a switched-off stage
   has no button), the ticket view (no hard-coded button, the stage declines)
   and the administration (the select writes `reachedBy`).

## Non-goals

- „Schließen“, „Wieder eröffnen“ and „Löschen“ stay buttons outside the
  stages; they are no milestone of the chain.
- No change of the answer of an assignment (`assignment-answer`): the
  technician answers the assignment in its own card.
- No change of the API routes and of the workflow events.

## Acceptance

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run wp:check
npm run i18n:check
npx vitest run
```

Expected result: all green.

## Handoff

- Files changed: the default chain and its rules, the ticket view, the
  administration of the stages, the texts, the tests, the spec, the backlog,
  the plan and the changelog.
- Interfaces added: the stage `decline`, the rule `decline#1`,
  `ESCALATION_STAGE_EVENTS` and the select „Workflow-Aktion“.
- Verified: the shared, web and API tests (with a database).
- Follow-up WP: none.
- Open question (if any): the buttons „Schließen“ and „Wieder eröffnen“ could
  become stages the same way, if the owner asks for it.
