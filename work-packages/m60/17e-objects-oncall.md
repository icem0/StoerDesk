# WP-M60-17e: the objects, the readiness and the subscriptions name the place of their help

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

- apps/web/src/features/objects/object-assignments.tsx
- apps/web/src/features/objects/object-import-page.tsx
- apps/web/src/features/oncall/my-shifts-page.tsx
- apps/web/src/features/oncall/offered-shifts-section.tsx
- apps/web/src/features/oncall/open-shifts-section.tsx
- apps/web/src/features/oncall/planning-section.tsx
- apps/web/src/features/oncall/readiness-calendar.tsx
- apps/web/src/features/oncall/reminder-section.tsx
- apps/web/src/features/settings/NtfySubscription.tsx
- apps/web/src/features/settings/WebPushSubscription.tsx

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
