# WP-M50-01: the button of a stage shows under its display condition (api + web)

format: ctx-256k
status: done
depends-on: WP-M45-04
phase: 50
milestone: m50
context-budget: 100k tokens
spec: specs/07-escalation.md §7.10, §7.11
spec-lines: 40
changed-lines: 640

files-read:

- PLAN.md §3, §3.1, §17
- specs/07-escalation.md §7.10, §7.11
- specs/03-ticket-workflow.md §3.4 (the visibility condition of a button, the discussed target)
- packages/shared/src/schemas/escalation-config.ts
- apps/api/src/escalation/config.ts
- apps/api/src/tickets/escalation.ts
- apps/api/src/tickets/detail.ts
- apps/web/src/admin/escalation-page.tsx
- apps/web/src/admin/escalation-stage-create-page.tsx

files-write:

- packages/shared/src/schemas/escalation-config.ts
- apps/api/src/db/schema.ts
- apps/api/src/db/migrations/0072_escalation_stage_condition.sql
- apps/api/src/db/migrations/meta/_journal.json
- apps/api/src/escalation/config.ts
- apps/api/src/tickets/escalation.ts
- apps/api/src/tickets/detail.ts
- apps/web/src/admin/escalation-page.tsx
- apps/web/src/i18n/locales/de/settings.json
- apps/web/src/i18n/locales/en/settings.json
- apps/api/src/tickets/__tests__/detail-stages.integration.spec.ts
- apps/web/src/admin/__tests__/escalation-display-condition.test.tsx
- apps/web/src/admin/__tests__/escalation-rules-editor.test.tsx
- apps/web/src/admin/__tests__/escalation-transfer.test.ts
- packages/shared/src/__tests__/escalation-config.test.ts

interfaces:

- `escalationStageConfigSchema.condition` — the display condition of a stage, default `{ all: [] }`
- column `escalation_stages.condition` (jsonb, migration `0072`)
- `readReachableStages(database, facts?)` — with facts only the stages whose display condition holds
- `readTicketConditionFacts(database, ticketId, now?)` — the facts of one ticket
- `newRule(stageKey, rules)` of the workflow page — the next inactive rule of a stage

## Task

The office reviewed the workflow page and asked for four corrections; this
package takes the stage itself, WP-M50-02 the actions.

1. The first condition of a stage decides whether the stage shows as a button
   on the ticket — the „Anzeigebedingung“ (specs/03 §3.4 discussed it as the
   visibility condition of a button). It is a field of the stage, not of a
   rule: the condition of a rule holds its waiting time (ADR-0064) and keeps
   deciding when the rule fires, so it is renamed „Auslösebedingung“ with its
   own help text. The first stage has no display condition: it acts when the
   ticket is created and is never a button; the page says so.
2. The ticket detail evaluates the display condition with the facts of the
   ticket (the facts of the escalation scan) and answers only the stages whose
   condition holds in `availableStages`.
3. A new stage could not be configured: the page offered no way to add a rule,
   so a stage without rules showed nothing to set. Every stage gets
   „Regel hinzufügen“; a new rule is inactive until it is switched on, so it
   never fires half-configured. A rule shows its number, its active switch and
   its remove button. A stage that no ticket event reaches says that it never
   becomes a button.
4. The page reads as a chain: a numbered rail joins the stages, a stage card
   carries its name, its state, the badge „Start“ or „nach …“, the display
   condition in its own frame and the rules below.
5. The merge markers that a merge left in a doc comment of
   `apps/api/src/tickets/escalation.ts` are removed (the newer text stays).

## Non-goals

- No change of the events that reach a stage (`reachedBy`) in the
  administration; a new stage still has none.
- No server check of the display condition on the workflow routes: the
  permission of the route stays the guard, the condition decides the offer.
- The actions (note visibility, the target of a status change) are WP-M50-02.

## Acceptance

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run test:run
npm run i18n:check
npm run wp:check
```

## Handoff

- Verified: typecheck, lint, i18n, wp check; the web tests of `src/admin`; the
  integration tests of `apps/api/src/escalation` and
  `detail-stages.integration.spec.ts` against a local PostgreSQL 16.
- The help of the display condition and of the trigger condition lives in
  `admin.escalation.display.help` and `admin.escalation.rule.triggerHelp`; the
  page-level texts of `help.json` (`stagesMore`, `actionsMore`) follow in
  WP-M50-02.
- The paragraph of §7.10 in `specs/07-escalation.md` follows in its own
  `docs(spec)` commit after WP-M50-02 (the file limit of the profile).
- Deviation: the rule editor renders its rules in a `div` instead of a nested
  list, so the stage list keeps one list item per stage.
