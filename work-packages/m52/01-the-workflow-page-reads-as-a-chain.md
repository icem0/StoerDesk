# WP-M52-01: the workflow page reads as a chain and rules are editable per stage (web)

format: ctx-256k
status: done
depends-on: WP-M45-04
phase: 52
milestone: m52
context-budget: 60k tokens
spec: specs/07-escalation.md §7.2, §7.3, §7.10; ADR-0073
spec-lines: 40
changed-lines: 260

files-read:

- PLAN.md §3, §3.1, §17
- docs/DECISIONS/0073-a-stage-is-entered-through-its-button.md
- apps/web/src/admin/escalation-page.tsx
- apps/web/src/admin/escalation-stage-create-page.tsx
- apps/web/src/i18n/locales/de/settings.json

files-write:

- apps/web/src/admin/escalation-page.tsx
- apps/web/src/i18n/locales/de/settings.json
- apps/web/src/i18n/locales/en/settings.json
- apps/web/src/admin/__tests__/escalation-display-condition.test.tsx
- apps/web/src/admin/__tests__/escalation-rules-editor.test.tsx

interfaces:

- `newRule(stageKey, rules)` of the workflow page — the next inactive rule of a stage
- „Regel hinzufügen“ on every stage, rule number, active switch and remove button per rule

## Task

The office reported that a new stage could not be configured: no rule could be
added to it. The page now:

1. shows a numbered chain of stage cards (rail with the number, name, state,
   „Start“ or „nach …“ badge);
2. offers „Regel hinzufügen“ on every stage; a new rule is inactive until it is
   switched on, so it never fires half-configured;
3. numbers every rule of a stage („Regel n“) with its active switch and its
   remove button;
4. names the first condition of a rule „Anzeigebedingung“ (ADR-0073: the
   condition of a stage rule is its display condition), the actions follow.

A stage-level condition field was drafted and dropped again: ADR-0073 decides
that the rule condition is the display condition, so no second field exists.

## Non-goals

- No migration and no new column (ADR-0073, decision 4).
- No change of the press or of `availableStages` (ADR-0073, WP-M50 is UI only).

## Acceptance

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run test:run
npm run i18n:check
npm run wp:check
```

## Handoff

- Verified: typecheck, lint, i18n, the web tests of `src/admin` (rules editor,
  add rule, numbering).
- Deviation: the rule editor renders rules in a `div` inside the stage card, so
  the stage list keeps one list item per stage.
