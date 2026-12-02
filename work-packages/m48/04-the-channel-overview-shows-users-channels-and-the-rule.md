# WP-M48-04: the channel overview shows the users, the channels and the rule

format: ctx-256k
status: done
depends-on: WP-M48-03b
phase: 48
milestone: m48
context-budget: 60k tokens
spec: specs/10-notifications.md §11.12
spec-lines: 40
changed-lines: 640

files-read:

- apps/web/src/admin/channels-page.tsx
- apps/web/src/admin/channel-page.tsx
- apps/web/src/admin/channel-form-parts.tsx
- packages/shared/src/schemas/notification.ts

files-write:

- apps/web/src/admin/channels-page.tsx
- apps/web/src/admin/channel-page.tsx
- packages/shared/src/schemas/notification.ts
- apps/web/src/i18n/locales/de/settings.json
- apps/web/src/i18n/locales/en/settings.json
- specs/10-notifications.md
- apps/web/src/admin/__tests__/channels-page.test.tsx
- apps/web/src/admin/__tests__/channel-page.test.tsx
- apps/web/src/admin/__tests__/channels-overview.test.tsx

interfaces:

- `COMING_SOON_CHANNEL_KINDS`, `ADMIN_CHANNEL_ORDER`, `isComingSoonChannel` (shared)
- `/admin/channels` overview, `/admin/channels/:kind` form page

## Task

The office: „E-Mail-Einstellungen sind doppelt vorhanden … auf admin/channels soll
eine Übersicht aller Nutzer sein … darunter für jeden Kanal ein Konfig-Button …
und die Vorgabe der Administration … bei Kanälen, die wir noch nicht programmiert
haben, coming soon.“

1. `/admin/channels` renders no form of a channel any more (the mailbox existed twice).
2. The channels of the users: one row per user, one column per channel (✓ ◐ –), the
   mandatory channels marked, the state against the rule.
3. The channels of the server: every channel with its state and „<Kanal> konfigurieren“
   to its own page (`/admin/email` for the mailbox).
4. The rule of the administration lists every channel; minimum and mandatory channels.
5. Signal, Telegram, Matrix and WhatsApp are „coming soon“ (decided by the office):
   no configure button, their page names them not ready, not selectable as mandatory.
6. `/admin/channels/:kind`: a back link, an empty form for a ready channel without a
   row, `/admin/channels/email` → `/admin/email`.

## Non-goals

- No change of the API; the compliance answer already carries the channels per user.
- The adapters of the coming-soon channels stay in the code.

## Acceptance

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run test:run
npm run i18n:check
npm run wp:check
```

## Handoff

- Tests moved, not weakened: the form tests of `channels-page.test.tsx` render the
  forms of the channels directly (the forms left the overview); the failing-list test
  reads its own section, because the overview now names every channel. The page tests
  of Matrix and Signal now assert „coming soon“ — the behaviour the office asked for.
- Verified: typecheck, lint, i18n:check, web tests (24 known failures of
  `admin-layout.test.tsx` exist without this change).
- Follow-up WP: none
