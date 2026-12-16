# WP-M67-02: the ticket view shows the pinned fields

format: ctx-256k
status: done
depends-on: WP-M67-01
phase: 67
milestone: m67
context-budget: 30k tokens
spec: specs/07-escalation.md §7.11
spec-lines: 12
changed-lines: 200

files-read:

- work-packages/m67/01-pinned-fields-of-the-workflow.md
- apps/web/src/admin/escalation-action-editor.tsx
- apps/web/src/features/tickets/ticket-detail-page.tsx

files-write:

- apps/web/src/admin/escalation-action-editor.tsx
- apps/web/src/admin/__tests__/escalation-actions-editor.test.tsx
- apps/web/src/features/tickets/ticket-detail-page.tsx
- apps/web/src/features/tickets/__tests__/ticket-detail-pinned-fields.test.tsx
- apps/web/src/i18n/locales/de/settings.json
- apps/web/src/i18n/locales/en/settings.json
- apps/web/src/i18n/locales/de/help.json
- apps/web/src/i18n/locales/en/help.json
- work-packages/m67/02-pinned-fields-in-the-ticket-view.md
- work-packages/README.md
- PLAN.md
- CHANGELOG.md

interfaces:

- the checkbox „Anpinnen“ (`data-testid="escalation-action-field-pinned"`)
- the area at the top of the ticket view (`data-testid="ticket-pinned-fields"`)

## Task

1. The action „Text erfassen“ of the workflow administration gets the checkbox
   „Anpinnen“ beside „Pflichtfeld“; it saves `pinned: true`. Its explanation is
   a `HelpPopover` and lives in the „Hilfe“ panel, never inline.
2. The ticket view shows `pinnedFields` at the very top, below the header, as
   „Name: Wert“ per field; no area while none is set.

## Non-goals

- No editing of a pinned value in the ticket view: the workflow captures it.

## Acceptance

- `escalation-actions-editor.test.tsx`: „Anpinnen“ saves `pinned: true`.
- `ticket-detail-pinned-fields.test.tsx`: the area shows „Name: Wert“ per field
  and is absent without pinned fields.

## Handoff

- Files changed: the action editor, the ticket view, the texts, the tests, the
  backlog, the plan and the changelog.
- Verified: the web tests, typecheck, lint, i18n check.
- Follow-up WP: none.
