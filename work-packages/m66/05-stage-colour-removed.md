# WP-M66-05: the colour of a workflow stage is removed

format: ctx-256k
status: done
depends-on: WP-M66-01
phase: 66
milestone: m66
context-budget: 40k tokens
spec: specs/07-escalation.md §7.11, §7.13
spec-lines: 10
changed-lines: 200

files-read:

- packages/shared/src/schemas/escalation-config.ts
- apps/api/src/escalation/config.ts
- apps/web/src/admin/escalation-page.tsx

files-write:

- packages/shared/src/schemas/escalation-config.ts
- apps/api/src/db/schema.ts
- apps/api/src/db/migrations/0100_drop_escalation_stage_color.sql
- apps/api/src/db/migrations/meta/_journal.json
- apps/api/src/escalation/config.ts
- apps/api/src/escalation/__tests__/config-routes.integration.spec.ts
- apps/web/src/admin/escalation-page.tsx
- apps/web/src/i18n/locales/de/settings.json
- apps/web/src/i18n/locales/en/settings.json
- work-packages/m66/05-stage-colour-removed.md

interfaces:

- `escalationStageConfigSchema` without `color`

## Task

With the colour of the statuses on every page the colour of a workflow stage
(WP-M54-05) is superfluous (owner, 2026-12-16).

1. The editor of a stage loses its colour field and the marker beside its name;
   the texts `stage.color` and `stage.colorNone` go.
2. The contract and the configuration carry no stage colour; an older export
   that still carries `color` is accepted and the key is stripped.
3. Migration `0100` drops `escalation_stages.color`.
4. Test: a stage set with a colour saves and the chain carries none.

## Non-goals

- No new languages beyond `de` and `en`.
- No change of the status keys and of the workflow events.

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

- Files changed: the stage colour is gone from the UI, the contract, the API and the table.
- Verified: the shared, web and API tests (with a database).
- Follow-up WP: none.
