# WP-M49-01: The mailbox is proven before it sends

format: ctx-256k
status: done
depends-on: WP-M48-02
phase: 49
milestone: m49
context-budget: 40k tokens
spec: specs/10-notifications.md §11.2, ADR-0070
spec-lines: 120
changed-lines: 420

files-read:

- specs/10-notifications.md (§11.2)
- apps/api/src/notifications/config.ts
- apps/api/src/notifications/channels/index.ts
- apps/api/src/notifications/routes.ts
- apps/web/src/admin/email-page.tsx

files-write:

- apps/api/src/notifications/config.ts
- apps/api/src/notifications/channels/index.ts
- apps/api/src/notifications/routes.ts
- apps/web/src/admin/email-page.tsx
- apps/web/src/i18n/locales/de/settings.json
- apps/web/src/i18n/locales/en/settings.json

interfaces:

- `readEmailChannelConfiguration(database, env, { forTest? })` — answers `verified` and `hasConfirmedRecipient`
- `recordEmailVerification(database, config)`

## Task

1. `readEmailChannelConfiguration` reads the proof of kind `email` and whether a confirmed mail address exists; `enabled` needs both, except for the test mail.
2. A delivered test mail of `POST /api/v1/admin/channels/email/test` records the proof for the fingerprint of host and sender.
3. The broadcast of the e-mail channel reaches the confirmed addresses of `notification_accounts` only.
4. `/admin/email` shows whether the mailbox is proven and reloads the state after a delivered test mail.
5. Tests: the unit tests of the configuration and the fakes of the outbox, the receivers and the registry, the integration tests of the mailbox, the web test of the page.

## Non-goals

- No change of the SMTP transport, the templates or the one-time code of the address.
- No second proof for other channels.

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
- Interfaces added: see `interfaces`
- Verified: typecheck, lint, test:run against a local PostgreSQL 16, wp:check
- Follow-up WP: none
- Open question: none

## Record

The e-mail channel entered the chain as soon as host and sender were set, and the broadcast went to the login address of every user. A mailbox nobody proved sent anyway and failed with `send_failed` on every ticket. The channel is now a channel only after a delivered test mail for the current host and sender and while one user confirmed an address (ADR-0070). The existing tests that configured a mailbox now record the proof through `__tests__/helpers/provenMailbox.ts`; the pre-existing test files were adapted to the new reads and none was weakened.
