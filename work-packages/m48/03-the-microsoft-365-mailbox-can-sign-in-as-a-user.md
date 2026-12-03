# WP-M48-03: the Microsoft 365 mailbox can sign in as a user — API (delegated Mail.Send)

format: ctx-256k
status: done
depends-on: WP-M48-01, WP-M48-02
phase: 48
milestone: m48
context-budget: 70k tokens
spec: specs/10-notifications.md §11.5b
spec-lines: 40
changed-lines: 560

files-read:

- docs/DECISIONS/0069-the-mailbox-has-two-ways-to-send.md
- apps/api/src/notifications/channels/m365.ts
- apps/api/src/notifications/config.ts
- apps/api/src/notifications/routes.ts
- apps/web/src/admin/email-page.tsx

files-write:

- apps/api/src/notifications/channels/m365.ts
- apps/api/src/notifications/channels/email.ts
- apps/api/src/notifications/channels/index.ts
- apps/api/src/notifications/config.ts
- apps/api/src/notifications/m365-login.ts
- apps/api/src/notifications/routes.ts
- apps/api/src/customers/mail.ts
- apps/api/src/index.ts
- packages/shared/src/schemas/notification.ts
- apps/api/src/notifications/channels/__tests__/m365.test.ts
- apps/api/src/notifications/__tests__/m365-login.unit.spec.ts
- docs/DECISIONS/0072-the-microsoft-365-mailbox-can-sign-in-as-a-user.md

interfaces:

- `GraphConfig.mode: 'app' | 'delegated'`, `onRefreshToken`
- `startDeviceLogin`, `pollDeviceLogin`
- `POST /api/v1/admin/channels/email/m365/login`, `POST …/login/poll`
- `config.authMode`

## Task

The first test answered 403 because `Mail.Send` was only delegated (ADR-0072).

1. `m365.ts`: refresh-token grant, `/me/sendMail`, rotated token handed to the caller,
   device code start and poll (with the account from `GET /me`).
2. `config.ts`/`routes.ts`: `authMode` in the settings; the delegated way never takes
   the environment secret; a way change without a new secret drops the old one.
3. `m365-login.ts` plugin with the two routes; the refresh token becomes the secret.
4. Tests for the adapter and the routes. The page is WP-M48-03b.

## Non-goals

- No `Mail.Send.Shared`, no sending as another mailbox, no redirect flow.

## Acceptance

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run test:run
npm run i18n:check
npm run wp:check
```

## Handoff

- Verified: typecheck, lint, i18n:check, API and web tests. Not verified against a real
  tenant (no Microsoft account in the development container).
- `routes.ts`, `index.ts` and `customers/mail.ts` were added to `files-write`
  (way-change rule, registration, one reader of the mailbox).
- Split: the WP named 14 source files (max 10); the page, its texts and the spec
  moved to WP-M48-03b.
- Follow-up WP: WP-M48-03b
