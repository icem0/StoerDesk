# WP-M48-03: the mailbox is used only when it is green

format: ctx-256k
status: done
depends-on: WP-M48-02
phase: 48
milestone: m48
context-budget: 60k tokens
spec: specs/10-notifications.md §11.2
spec-lines: 60
changed-lines: 520

files-read:

- PLAN.md §3.1, §17
- apps/api/src/notifications/config.ts
- apps/api/src/notifications/routes.ts
- apps/api/src/customers/mail.ts
- apps/web/src/admin/email-page.tsx

files-write:

- apps/api/src/notifications/config.ts
- apps/api/src/notifications/routes.ts
- apps/api/src/notifications/confirmation.ts
- apps/api/src/customers/mail.ts
- apps/web/src/admin/email-page.tsx
- apps/web/src/admin/channel-form-parts.tsx
- apps/web/src/i18n/locales/de/settings.json
- apps/web/src/i18n/locales/en/settings.json
- apps/api/src/notifications/__tests__/config.unit.spec.ts

interfaces:

- `readEmailChannelConfiguration(db, env, { requireVerified? })` answers `verified`
- `recordEmailProof(db, env, delivered)`, `emailFingerprint(config, secret)`

## Task

1. The e-mail channel counts as **green** only while a delivered test send proved
   the current connection (row `notification_channel_verifications`, kind `email`,
   fingerprint over transport, tenant, client, host, port, TLS, user, sender and a
   digest of the secret). Any change of those values makes the proof void.
2. Before that no mail is tried: the outbox, the escalation, the health check, the
   personal chain, the confirmation code and the customer portal (registration,
   forgotten password) treat the mailbox as not configured. Web stays unaffected.
3. The test send of the administration is the only reader of the unproven mailbox;
   it stores the proof on success and **withdraws** it on failure.
4. The mailbox page names the state (green / not verified) and refreshes after the
   test; `reasons` of the portal gets `not_verified`.

## Non-goals

- No change to the other channels, no new route, no migration (table exists).

## Acceptance

```bash
npm run check
```

## Handoff

- Verified: typecheck, lint, API tests with a local PostgreSQL 16 (185 files), web
  tests of `src/admin`. The Docker smoke test is unverified (no daemon).
- Existing tests that configured a mailbox row now store a proof first
  (`recordEmailProof`); the phase-41 exit test got a case for the unproven mailbox.
- Not mine: `app-version.test.ts` fails on a checkout without git tags.
- Follow-up WP: none
