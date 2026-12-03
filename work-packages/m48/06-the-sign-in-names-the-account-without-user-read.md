# WP-M48-06: the sign-in names the account without User.Read

format: ctx-256k
status: done
depends-on: WP-M48-03b
phase: 48
milestone: m48
context-budget: 30k tokens
spec: specs/10-notifications.md §11.5b
spec-lines: 30
changed-lines: 220

files-read:

- apps/api/src/notifications/channels/m365.ts
- apps/api/src/notifications/m365-login.ts
- apps/web/src/admin/email-page.tsx

files-write:

- apps/api/src/notifications/channels/m365.ts
- apps/api/src/notifications/m365-login.ts
- packages/shared/src/schemas/notification.ts
- apps/web/src/admin/email-page.tsx
- apps/web/src/i18n/locales/de/settings.json
- apps/web/src/i18n/locales/en/settings.json
- apps/api/src/notifications/channels/__tests__/m365.test.ts
- apps/web/src/admin/__tests__/email-transport.test.tsx

interfaces:

- `M365LoginPollResponse.detail` (the AADSTS number)

## Task

The office: after the code and the second factor the page said „Die Anmeldung ist
fehlgeschlagen“. The token was granted for `Mail.Send` only; the server then asked
`GET /me` for the address, which needs `User.Read` — Microsoft answered 403.

1. The sign-in asks for `openid profile email` as well; the account comes from the ID
   token (`email`, `preferred_username`, `upn`); `GET /me` stays the fallback.
2. `invalid_client` / AADSTS7000218 (public client flows off) gets its own code and text.
3. A failed sign-in carries the AADSTS number; the page shows it, the server logs code and
   number (never a token).
4. A sign-in without a readable account is `m365_login_no_account`.

## Non-goals

- No change of the app way or of the sending.

## Acceptance

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run test:run
npm run i18n:check
npm run wp:check
```

## Handoff

- Verified: typecheck, lint, i18n:check, API tests (187 files), web tests of `src/admin`.
  Not verified against a real tenant.
- Follow-up WP: none
