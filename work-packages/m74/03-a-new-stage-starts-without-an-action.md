# WP-M74-03: a new stage starts without an action

format: ctx-256k
status: done
depends-on: WP-M74-02
phase: 74
context-budget: 30k tokens
spec: PLAN.md §16
spec-lines: 10
changed-lines: 80

files-read:

- PLAN.md §16
- apps/web/src/admin/escalation-page.tsx
- apps/web/src/admin/escalation-stage-create-page.tsx
- apps/web/src/admin/__tests__/escalation-stage-create-page.test.tsx

files-write:

- apps/web/src/admin/escalation-page.tsx
- apps/web/src/admin/__tests__/escalation-stage-create-page.test.tsx
- docs/repo-map/web-admin.md
- CHANGELOG.md
- PLAN.md
- work-packages/README.md

interfaces:

- `AddStageForm` — names, ID, active and symbol only; the new stage is written
  with `reachedBy: []`

## Task

The form „Stufe hinzufügen“ at `/admin/workflow/stages/new` asked for a
„Workflow-Aktion“ (WP-M65-01). The owner wants a stage created first; its
action and its rules (conditions and actions) are defined on the stage after it
exists, never in the form that creates it. The select of the workflow action
leaves the form; a new stage is written without an action. The select stays in
the tab of an existing stage.

## Non-goals

- No change of the tab of an existing stage, of its rules and of the server.

## Acceptance

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run test:run
npm run i18n:check
npm run wp:check
```

Expected: all green; the test of the create page proves the form has no
„Workflow-Aktion“ and writes `reachedBy: []`.

## Handoff

- Files changed: see `files-write`.
- Interfaces added: none.
- Verified: `npm run check` (see the commit).
- Follow-up WP: none.
- Open question: none.
