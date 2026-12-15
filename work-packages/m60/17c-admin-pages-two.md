# WP-M60-17c: the workflow and mail pages name the place of their help

format: ctx-256k
status: done
depends-on: WP-M60-17
phase: 60
milestone: m60
context-budget: 30k tokens
spec: specs/13-ui.md
spec-lines: 20
changed-lines: 120

files-read:

- specs/13-ui.md §14.13
- apps/web/src/components/help-popover.tsx

files-write:

- apps/web/src/admin/detected-errors-page.tsx
- apps/web/src/admin/email-page.tsx
- apps/web/src/admin/escalation-action-editor.tsx
- apps/web/src/admin/escalation-condition-builder.tsx
- apps/web/src/admin/escalation-page.tsx
- apps/web/src/admin/legal-page.tsx
- apps/web/src/admin/logs-page.tsx
- apps/web/src/admin/oncall-page.tsx
- apps/web/src/admin/role-form-parts.tsx
- apps/web/src/admin/roles-page.tsx

interfaces:

- `HelpPopover({ text, topic?, className? })`

## Task

Every `HelpPopover` of these files hands over the name of its place as
`topic` instead of the accessible name `label={t('help:triggerFor', …)}`,
so the help of the header lists the explanation under that name (WP-M60-17).

## Non-goals

- No text, no layout and no behaviour of the pages changes.

## Acceptance

```bash
npm run check
```

Expected result: all green.

## Handoff

- Mechanical migration of the call sites, one commit.
