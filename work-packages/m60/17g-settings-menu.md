# WP-M60-17g: the settings menu names the place of its help and the old name goes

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

- apps/web/src/settings/settings-menu.tsx
- apps/web/src/settings/settings-page.tsx
- apps/web/src/settings/sticker-template-page.tsx
- apps/web/src/components/help-popover.tsx

interfaces:

- `HelpPopover({ text, topic?, className? })`

## Task

The last call sites follow, and `HelpPopover` drops the older `label`. Every `HelpPopover` of these files hands over the name of its place as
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
