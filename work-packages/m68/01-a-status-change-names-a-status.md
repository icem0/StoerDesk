# WP-M68-01: a status change of the workflow names a status of the status administration

format: ctx-256k
status: done
depends-on: WP-M66-05
phase: 68
milestone: m68
context-budget: 60k tokens
spec: specs/07-escalation.md §7.5
spec-lines: 20
changed-lines: 220

files-read:

- specs/07-escalation.md §7.5
- packages/shared/src/schemas/escalation-config.ts
- apps/api/src/escalation/actions.ts
- apps/api/src/escalation/config.ts
- apps/web/src/admin/escalation-action-editor.tsx

files-write:

- packages/shared/src/schemas/escalation-config.ts
- apps/api/src/escalation/actions.ts
- apps/api/src/escalation/config.ts
- apps/api/src/db/migrations/0102_status_change_names_a_status.sql
- apps/api/src/db/migrations/meta/_journal.json
- apps/web/src/admin/escalation-action-editor.tsx
- apps/web/src/admin/escalation-page.tsx
- apps/web/src/i18n/locales/de/settings.json
- apps/web/src/i18n/locales/en/settings.json
- apps/api/src/db/__tests__/status-change-names-a-status.integration.spec.ts
- apps/api/src/escalation/__tests__/actions.integration.spec.ts
- apps/api/src/escalation/__tests__/config-routes.integration.spec.ts
- apps/web/src/admin/__tests__/escalation-actions-editor.test.tsx
- work-packages/m68/01-a-status-change-names-a-status.md

interfaces:

- `status_change` action: `toStatus` (required), `toStage` is gone
- `EscalationActionEditor` takes `statuses: { key, name }[]` instead of `stages`

## Task

The owner (2026-12-16): the workflow page offered a „Statuswechsel“ with a
„Ziel-Stufe“ while the statuses live in the status administration — that has to
be one thing. Statuses are defined only under „Status“; the workflow refers to
them.

1. The action „Statuswechsel“ offers the active statuses of the status
   administration by their display name („Ziel-Status“); the contract carries
   `toStatus` only.
2. The dispatcher sets the status and writes the event of the first active stage
   (by position) whose workflow event sets that status, so the stage counts as
   reached; without such a stage it writes one `escalation_note` as before.
3. Migration `0102` gives every stored action with `toStage` the status of the
   event of its stage; an action that also names `toStatus` keeps it; an action
   whose stage reaches no workflow event is removed (it never did anything). The
   read of an older configuration or export maps `toStage` the same way.

## Non-goals

- No change of the workflow events and of `WORKFLOW_EVENT_STATUS`.

## Acceptance

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run wp:check
npm run i18n:check
npx vitest run
```

## Handoff

Done. The status administration is the only place that defines statuses; the
workflow refers to them through `toStatus`. Migration `0102` converts stored
actions; an older export with `toStage` is mapped on read.
