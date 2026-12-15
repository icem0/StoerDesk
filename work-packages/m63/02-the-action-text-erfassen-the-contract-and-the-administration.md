# WP-M63-02: the action „Text erfassen“ — the contract and the administration

format: ctx-256k
status: done
depends-on: WP-M63-01
phase: 63
milestone: m63
context-budget: 45k tokens
spec: specs/07-escalation.md §7.5
spec-lines: 90
changed-lines: 320

files-read:

- PLAN.md §16, §17
- specs/07-escalation.md §7.3–§7.5
- packages/shared/src/schemas/escalation-config.ts
- apps/api/src/escalation/config.ts
- apps/api/src/db/migrations/0082_escalation_readiness_note.sql
- apps/web/src/admin/escalation-action-editor.tsx
- apps/web/src/admin/__tests__/escalation-actions-editor.test.tsx
- docs/DECISIONS/0073-a-stage-is-entered-through-its-button.md

files-write:

- packages/shared/src/schemas/escalation-config.ts
- apps/api/src/escalation/config.ts
- apps/api/src/db/migrations/0098_escalation_action_capture_text.sql
- apps/api/src/db/migrations/meta/_journal.json
- docs/DECISIONS/0087-the-stage-asks-the-fields-of-its-rule.md
- docs/DECISIONS.md
- apps/web/src/admin/escalation-action-editor.tsx
- apps/web/src/i18n/locales/de/settings.json
- apps/web/src/i18n/locales/en/settings.json
- specs/07-escalation.md

interfaces:

- `ESCALATION_ACTION_TYPES` (the type `capture_text`)
- `stageFieldNamesSchema`, `stageFieldName(names, locale)`
- `stageFieldValueSchema`, `stageFieldValuesSchema`, `stageFieldValueOf(values, key)`
- `escalationActionConfigSchema` (the member `capture_text`)

## Task

The office asked for a new action that asks the office for a text: the name of
the field is chosen in the action, the button of the stage asks it, and the
history carries the value („Auftragsnummer: 0815“). The action shall be
selectable in the rule of **every** stage, and the name of the stage shall say
nothing about what the stage asks (ADR-0087).

1. `packages/shared/src/schemas/escalation-config.ts`: the action type
   `capture_text` joins the catalogue. The action carries `names` (the name of
   the field per language `de`/`en`), `required` (the office has to fill the
   field — the default) and `internal` (the entry stays out of the portal).
   The helpers `stageFieldName` (the name in the language of the reader, `de`
   as the fallback) and `stageFieldValueOf` (the value of the press, an empty
   text is no value) belong to the contract.
2. `apps/api/src/escalation/config.ts`: the configuration service writes the
   action into the `config` jsonb of the row — `{ names, required, internal }`.
   The value itself never lives in the configuration.
3. `apps/api/src/db/migrations/0098_escalation_action_capture_text.sql`: the
   CHECK of the action types learns the new type. No column is added and no
   installed action row becomes invalid.
4. `apps/web/src/admin/escalation-action-editor.tsx`: the type list of the
   editor offers „Text erfassen“ in every rule — the list is the catalogue of
   the contract. The action asks for the name of the field per language, for
   the flag _Pflichtfeld_ and for the visibility of the entry.
5. `de`/`en` of `settings.json`: the type label „Text erfassen“/`Capture text`
   and the labels of the three fields.
6. `docs/DECISIONS/0087-…md` and `specs/07-escalation.md` §7.5: the decision
   and the row of the action in the table of §7.5.

## Non-goals

- No runtime yet: the button of the stage does not ask the field and the
  history does not carry the value — that is WP-M63-03.
- No default action: a fresh installation asks nothing until the office adds
  the action to a stage. The seeded rules keep their empty action list.
- No change of the hardcoded input of the work order — it goes with the
  runtime (WP-M63-03).

## Acceptance

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run wp:check
npm run i18n:check
npx vitest run packages/shared/src/__tests__/escalation-config.test.ts
npx vitest run apps/web/src/admin/__tests__/escalation-actions-editor.test.tsx
npx vitest run apps/api/src/escalation/__tests__/config-routes.integration.spec.ts
```

Expected result: all green; the new cases fail before the change and pass
after it.

## Handoff

- Files changed: the contract of the action, the configuration service, the
  migration `0098`, the editor of the actions, both locales of the
  administration, the decision and the row of the action in §7.5.
- Interfaces added: the type `capture_text`, `stageFieldNamesSchema`,
  `stageFieldName`, `stageFieldValueSchema`, `stageFieldValuesSchema` and
  `stageFieldValueOf`.
- Verified: typecheck, lint, the i18n check, the work-package check, the
  shared contract (71 cases), the editor of the actions (19 cases) and the
  configuration API (21 cases).
- Follow-up WP: WP-M63-03 — the runtime: the detail answer carries the fields
  of the reachable stages, the press of the stage asks them, the history writes
  „Auftragsnummer: 0815“ and the hardcoded input of the work order goes.
- Open question (if any): the ⓘ of the new action in the editor — the help
  texts of the page carry one panel per mechanism; the panel of the new action
  is a remark of this package, not work of its own.
