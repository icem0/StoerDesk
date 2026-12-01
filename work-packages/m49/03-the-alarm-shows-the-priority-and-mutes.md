# WP-M49-03: The alarm shows the priority and the mute button works

format: ctx-256k
status: done
depends-on: WP-M49-02
phase: 49
milestone: m49
context-budget: 30k tokens
spec: specs/10-notifications.md §11.17, ADR-0048
spec-lines: 60
changed-lines: 260

files-read:

- apps/web/src/components/alarm-banner.tsx
- apps/api/src/notifications/items.ts
- apps/api/src/notifications/mute.ts

files-write:

- apps/web/src/components/alarm-banner.tsx
- apps/web/src/components/__tests__/alarm-banner.test.tsx
- apps/api/src/notifications/items.ts
- apps/api/src/notifications/routes.ts
- packages/shared/src/schemas/notification.ts
- apps/web/src/i18n/locales/de/common.json
- apps/web/src/i18n/locales/en/common.json

interfaces:

- `GET /api/v1/notifications/items/unread-count` answers `{ count, priority }`
- `highestUnreadPriority(database, userId)`

## Task

1. The button „1 Stunde stumm“ posted to `/api/v1/notifications/mute` through `apiFetch`, which already prefixes `/api` — the request went to `/api/api/v1/…` and answered 404, so nothing happened. The path is `/v1/notifications/mute` now, the answer is shown at once and a failure is named.
2. The unread count answers the highest priority of the unhandled ticket tasks; the band is colored by it and names it in a chip.
3. Tests: the button posts to the right URL and shows the silence, the priority colors the band, `highestUnreadPriority` answers the priority.

## Non-goals

- No change of the length of the silence or of the sound.

## Acceptance

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run test:run
npm run wp:check
```

Expected: all green.

## Handoff

- Files changed: see `files-write`
- Interfaces added: `priority` of the unread count
- Verified: typecheck, lint, test:run, wp:check
- Follow-up WP: none
- Open question: none

## Record

The silence never worked in the browser: the test of the band only read the three GET routes and never clicked the button, so the double `/api` prefix of the POST stayed unseen. The new test clicks the button and asserts the URL.
