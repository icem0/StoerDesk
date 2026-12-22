# WP-M48-07: the customer portal and the code of a user wait for the tested mailbox

format: ctx-256k
status: done
depends-on: WP-M48-06
phase: 48
milestone: m48
context-budget: 40k tokens
spec: specs/19-customer-portal.md §19.13
spec-lines: 40
changed-lines: 200

files-read:

- docs/DECISIONS/0077-a-mailbox-sends-only-after-a-verified-test-send.md
- apps/api/src/notifications/config.ts

files-write:

- apps/api/src/customers/mail.ts
- apps/api/src/notifications/confirmation.ts
- apps/web/src/admin/channels-page.tsx
- apps/web/src/admin/email-page.tsx
- apps/web/src/i18n/locales/de/settings.json
- apps/web/src/i18n/locales/en/settings.json
- specs/10-notifications.md
- specs/19-customer-portal.md

interfaces:

- `readMailbox`: `available` needs the verification, reason `not_verified`

## Task

PR #41 (2026-12-01) was overtaken by WP-M48-03 and ADR-0077. Two send paths of it were
still missing: they sent over a mailbox that no test send had verified.

1. The customer portal (registration, forgotten password) treats an untested mailbox as
   not ready and names the reason `not_verified`.
2. The confirmation code of a user goes over the gate of ADR-0077. It reads the mailbox
   through `readMailbox`, so it also goes out over Microsoft 365 (it knew SMTP only).
3. `/admin/email` and `/admin/channels` name an untested mailbox as not verified.

## Non-goals

- The fingerprint stays without the secret (ADR-0077 §3); a failed test does not
  withdraw an earlier verification.

## Acceptance

```bash
npm run check
```

## Handoff

- Existing tests with a mailbox row now verify it first (`verifyMailbox`).
- Not verified against a real Microsoft 365 tenant.
- Follow-up WP: none
