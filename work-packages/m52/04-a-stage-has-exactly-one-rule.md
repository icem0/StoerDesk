# WP-M52-04: a stage has exactly one rule, created with the stage (api + web + shared)

format: ctx-256k
status: done
depends-on: WP-M52-03
phase: 52
milestone: m52
context-budget: 80k tokens
spec: specs/07-escalation.md §7.11
spec-lines: 40
changed-lines: 450

files-read:

- PLAN.md §3, §3.1, §17
- specs/07-escalation.md §7.4, §7.11
- packages/shared/src/schemas/escalation-config.ts
- apps/api/src/escalation/config.ts
- apps/api/src/db/schema.ts
- apps/web/src/admin/escalation-page.tsx
- apps/web/src/admin/escalation-transfer.ts

files-write:

- packages/shared/src/schemas/escalation-config.ts
- apps/api/src/escalation/config.ts
- apps/api/src/db/schema.ts
- apps/api/src/db/migrations/0082_one_rule_per_stage.sql
- apps/web/src/admin/escalation-page.tsx
- apps/web/src/admin/escalation-transfer.ts
- apps/web/src/i18n/locales/de/settings.json
- apps/web/src/i18n/locales/en/settings.json

interfaces:

- `escalation_rules.stage_key` — unique per stage (at most one rule per stage)
- `PUT /api/v1/escalation/config` — refuses two rules of one stage (`400 invalid_request`)
- `AddStageForm` — creates the stage and its one inactive rule in one write
- `newRule` — removed; „Regel hinzufügen“, „Regel entfernen“ and „Regel n“ leave the page

## Task

WP-M52-01 added „Regel hinzufügen“ to fix the report „a new stage cannot be
configured“. That was the wrong fix: a stage is one button of the ticket view
(ADR-0073), its rule is the display condition plus the actions of the click —
several rules per stage have no meaning.

1. A stage has exactly one rule. The key of the rule is derived from the stage
   key; the rule is created together with the stage (empty condition, no
   actions, inactive), so a new stage can be configured at once.
2. „Regel hinzufügen“, „Regel entfernen“ and the heading „Regel n“ are removed
   from the workflow page; the rule body (active switch, display condition,
   actions) stays.
3. The schema refuses two rules of one stage; a unique index on
   `escalation_rules.stage_key` (for rules with a stage) holds it in the
   database. A rule without a stage (a deadline rule of ADR-0064) is not
   affected.
4. Migration `0082` merges an installation that has several rules per stage:
   the first rule stays, the actions of the further rules move into it and the
   condition of such a rule becomes an additional condition of each moved
   action, so the behaviour of the press stays the same. The further rules are
   deleted afterwards.

## Non-goals

- No change of the display condition or of the action editor.
- No change of rules without a stage.

## Acceptance

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run test:run
npm run i18n:check
npm run wp:check
```

The migration test runs against a database with two rules on one stage and
checks the merged rule (the actions of both, the conditions of the second on its
actions) and the unique index.

## Handoff

- Verified: typecheck, lint, i18n, wp check; the web tests of `src/admin`, the shared tests, the escalation integration specs and `escalation-one-rule-per-stage.integration.spec.ts` (the migration on a prepared state) against a local PostgreSQL 16.
- Default workflow: the second rule of the stage `acceptance` (`acceptance#2`) is gone; an installation that has it is merged by `0082`.
- A timer leaf in the condition of a merged further rule becomes a leaf of the action condition; it is read as a condition of the click, not as a display condition — a rare case, noted here.
- Open question: a stage whose rules are all inactive keeps its one (inactive)
  rule; the migration never activates a rule.
