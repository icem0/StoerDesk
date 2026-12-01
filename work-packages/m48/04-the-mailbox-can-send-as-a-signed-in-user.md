# WP-M48-04: the Microsoft 365 mailbox can send as a signed-in user

format: ctx-256k
status: done
depends-on: WP-M48-03
phase: 48
milestone: m48
context-budget: 70k tokens
spec: specs/10-notifications.md §11.5a
spec-lines: 60
changed-lines: 700

files-read:

- PLAN.md §3.1, §17
- apps/api/src/notifications/channels/m365.ts
- apps/api/src/notifications/config.ts
- apps/web/src/admin/email-page.tsx

files-write:

- apps/api/src/notifications/channels/m365.ts
- apps/api/src/notifications/channels/email.ts
- apps/api/src/notifications/channels/index.ts
- apps/api/src/notifications/m365-signin.ts
- apps/api/src/notifications/config.ts
- apps/api/src/notifications/routes.ts
- apps/api/src/customers/mail.ts
- apps/web/src/admin/email-page.tsx
- apps/web/src/i18n/locales/de/settings.json
- apps/web/src/i18n/locales/en/settings.json

interfaces:

- `config.m365Auth` `application` | `delegated`
- `POST /api/v1/admin/channels/email/m365/signin` and `…/signin/complete`

## Task

1. `m365Auth` chooses application or delegated permission (ADR-0070).
2. Delegated: device code sign-in, refresh token as secret, `/me/sendMail`,
   rotation written back, account becomes the sender.
3. The proof of WP-M48-03 uses the account for this way; a new sign-in withdraws it.
4. The page offers the choice, the sign-in with code and polling, the error texts.

## Non-goals

- No redirect-based OAuth, no SMTP XOAUTH2.

## Acceptance

```bash
npm run check
```

## Handoff

- Verified: typecheck, lint, i18n:check, API tests with local PostgreSQL, web admin tests.
  Not verified against a real Microsoft 365 tenant — unverified.
- Follow-up WP: none
