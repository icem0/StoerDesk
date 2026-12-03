# WP-M51-02: a note chooses its visibility and a status change names a stage (api + web)

format: ctx-256k
status: done
depends-on: WP-M51-01
phase: 51
milestone: m51
context-budget: 80k tokens
spec: specs/07-escalation.md §7.5
spec-lines: 60
changed-lines: 360

files-read:

- PLAN.md §3, §3.1, §17
- specs/07-escalation.md §7.5, §7.13
- packages/shared/src/schemas/escalation-config.ts
- apps/api/src/escalation/actions.ts
- apps/api/src/escalation/config.ts
- apps/api/src/tickets/workflow.ts
- apps/web/src/admin/escalation-action-editor.tsx
- apps/web/src/admin/escalation-transfer.ts

files-write:

- packages/shared/src/schemas/escalation-config.ts
- apps/api/src/escalation/actions.ts
- apps/api/src/escalation/config.ts
- apps/web/src/admin/escalation-action-editor.tsx
- apps/web/src/admin/escalation-page.tsx
- apps/web/src/admin/escalation-transfer.ts
- apps/web/src/i18n/locales/de/settings.json
- apps/web/src/i18n/locales/en/settings.json
- apps/web/src/i18n/locales/de/help.json
- apps/web/src/i18n/locales/en/help.json
- apps/api/src/escalation/__tests__/actions.integration.spec.ts
- apps/api/src/escalation/__tests__/config-routes.integration.spec.ts
- apps/web/src/admin/__tests__/escalation-actions-editor.test.tsx

interfaces:

- `history` action: `internal?: boolean` — `true` writes an `internal_comment`
- `status_change` action: `toStage?: string` beside the older `toStatus?`; one of them is required (`status_change_needs_target`)
- `EscalationActionEditor` takes `stages: { key, name }[]` instead of `statuses`

## Task

The second half of the office's review of `/admin/workflow` (WP-M51-01 took the
stage).

1. A note action („Notiz“) chooses its visibility: „Normal (Kunde sieht sie)“
   writes a `comment`, „Intern“ an `internal_comment` the customer portal never
   shows.
2. A status change lists no hard-coded status keys any more but the workflow
   stages of the page — the active stages that a workflow event reaches, by
   their display name. The dispatcher writes the first event of the stage and
   sets the status of that event, so the stage counts as reached and the
   history names the step; the notification of the rule names that status.
3. The configuration service refuses a target stage that no workflow event
   reaches (`400 invalid_status_key` on `…toStage`); an older action with
   `toStatus` keeps working and keeps its check. The import of a file checks a
   status reference only for such an older action.
4. The German name of the type is „Statuswechsel“; the help texts of the stages
   and of the actions name the display condition, the trigger condition, the
   internal note and the stage target.

## Non-goals

- No migration of stored `toStatus` actions: they stay valid until the office
  picks a stage.
- No side effects of the written event beyond status and stage (no reviewer,
  no assignment, no work-order number) — the status change of ADR-0027 sets the
  state directly, as before.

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
  integration tests of `apps/api/src/escalation` against a local PostgreSQL 16.
- The paragraph of §7.5 in `specs/07-escalation.md` follows in the
  `docs(spec)` commit of phase 50 (the file limit of the profile).
