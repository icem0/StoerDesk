# WP-M52-03: the stages have IDs and no hierarchy, the conditions are numbered after their action (web + shared)

format: ctx-256k
status: done
depends-on: WP-M52-02
phase: 52
milestone: m52
context-budget: 80k tokens
spec: specs/07-escalation.md §7.11
spec-lines: 40
changed-lines: 420

files-read:

- PLAN.md §3, §3.1, §17
- specs/07-escalation.md §7.11
- packages/shared/src/schemas/escalation-config.ts
- apps/api/src/escalation/config.ts
- apps/api/src/tickets/escalation.ts
- apps/web/src/admin/escalation-page.tsx
- apps/web/src/admin/escalation-action-editor.tsx
- apps/web/src/admin/escalation-condition-builder.tsx
- apps/web/src/admin/escalation-stage-create-page.tsx

files-write:

- packages/shared/src/schemas/escalation-config.ts
- apps/web/src/admin/escalation-page.tsx
- apps/web/src/admin/escalation-action-editor.tsx
- apps/web/src/admin/escalation-condition-builder.tsx
- apps/web/src/i18n/locales/de/settings.json
- apps/web/src/i18n/locales/en/settings.json
- apps/web/src/i18n/locales/de/help.json
- apps/web/src/i18n/locales/en/help.json
- specs/07-escalation.md
- packages/shared/src/__tests__/escalation-config.test.ts
- apps/api/src/escalation/__tests__/stage-chain-exit.integration.spec.ts
- apps/web/src/admin/__tests__/escalation-stage-tab.test.tsx
- apps/web/src/admin/__tests__/escalation-stage-create-page.test.tsx
- apps/web/src/admin/__tests__/escalation-rules-editor.test.tsx
- apps/web/src/admin/__tests__/escalation-actions-editor.test.tsx

interfaces:

- `arrangeStages(stages, firstStageKey, fromKey, toKey)` — the new view order, positions 1…n, start stage on top
- `withoutStage(stages, key, firstStageKey)` — removes a stage, its dependants hang at the start stage
- `suggestStageKey(name)` — the ID a German name suggests
- `EscalationConditionBuilder` takes `numberPrefix?: string`
- `validateEscalationStageChain` no longer compares the position with the predecessor's

## Task

The office's second review of `/admin/workflow`:

1. Every condition shows its number in front of its row like an action does:
   „Bedingung #1“ for the display condition of a rule, „Bedingung #1#2“ for
   the second condition of the first action.
2. A light dashed line parts an action from its conditions — lighter than the
   frame between two actions or two stages.
3. The stages have no hierarchy (ADR-0073: a stage is entered through its
   button). The numbered rail 1, 2, 3 and the „nach …“ label go, a stage shows
   its ID; the editor of a stage loses the predecessor select; the form of a
   new stage asks the ID (suggested from the German name) and the names, no
   position and no predecessor — the new stage is placed at the end and hangs
   at the start stage.
4. The order of the stages is only the view: a stage is dragged by its handle
   onto another place (or moved with „Nach oben/unten verschieben“ in its
   menu); the start stage stays on top and is neither dragged nor a drop
   target. The positions are renumbered 1…n and saved; the shared chain check
   accepts a stage before its predecessor.

## Non-goals

- No removal of the `predecessor` column: the start stage is still the stage
  without a predecessor, and the clock of older rule rows (`escalationStageClockEvents`)
  still reads it.
- No change of the ticket view or the stage-entry engine.

## Acceptance

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run test:run
npm run i18n:check
npm run wp:check
```

## Handoff

- Verified: typecheck, lint, i18n, wp check; the web tests of `src/admin`, the
  shared tests and `stage-chain-exit.integration.spec.ts` against a local
  PostgreSQL 16; the page was looked at in a browser with mocked API answers.
