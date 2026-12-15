# WP-M60-17f: the tickets, the statistics and the settings pages name the place of their help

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

- apps/web/src/features/stats/stats-page.tsx
- apps/web/src/features/tickets/internal-create-page.tsx
- apps/web/src/features/tickets/photo-upload.tsx
- apps/web/src/features/tickets/report-form-parts.tsx
- apps/web/src/features/tickets/report-registration.tsx
- apps/web/src/features/tickets/ticket-detail-page.tsx
- apps/web/src/features/tickets/ticket-send-page.tsx
- apps/web/src/settings/branding-page.tsx
- apps/web/src/settings/my-settings-page.tsx
- apps/web/src/settings/notifications-page.tsx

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
