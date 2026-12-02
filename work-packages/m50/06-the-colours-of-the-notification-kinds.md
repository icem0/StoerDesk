# WP-M50-06: the colours of the notification kinds

format: ctx-256k
status: done
depends-on: WP-M50-05
phase: 50
milestone: m50
context-budget: 60k tokens
spec: PLAN.md §14
spec-lines: 80
changed-lines: 400

files-read:

- PLAN.md §3, §14, §17
- apps/web/src/components/Shell.tsx
- apps/web/src/styles.css

files-write:

- packages/shared/src/schemas/settings.ts
- apps/api/src/settings/notifications.ts
- apps/web/src/features/notifications/inbox-page.tsx
- apps/web/src/admin/channels-page.tsx
- apps/web/src/i18n/locales/de/settings.json
- apps/web/src/i18n/locales/en/settings.json

interfaces:

- settings row `notification-colors`: one colour per category `ticket`, `oncall`, `system`

## Task

1. The administration of the notifications sets one colour per kind of notification.
2. The inbox marks each entry with the colour of its kind; the kind keeps its word.

## Non-goals

- No change of the emergency notice (`PLAN.md` §2).
- No feature of another work package of phase 50.

## Acceptance

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run test:run
npm run i18n:check
npm run wp:check
```

## Handoff

- Verified: settings notification integration test, web admin and inbox tests, `npm run check:static`. The colours are set in `/admin/channels` (Kanäle und Alarm), the place the notifications are set up.
