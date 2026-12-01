# WP-M48-01: the mailbox sends over SMTP or Microsoft 365 (API)

format: ctx-256k
status: done
depends-on: none
phase: 48
milestone: m48
context-budget: 70k tokens
spec: specs/10-notifications.md §11.5a
spec-lines: 80
changed-lines: 620

files-read:

- PLAN.md §3, §4, §4.1, §17, §18
- docs/DECISIONS/0069-the-mailbox-has-two-ways-to-send.md
- apps/api/src/notifications/channels/email.ts
- apps/api/src/notifications/config.ts
- apps/api/src/customers/mail.ts
- apps/api/src/config/env.ts

files-write:

- apps/api/src/notifications/channels/m365.ts
- apps/api/src/notifications/channels/email.ts
- apps/api/src/notifications/config.ts
- apps/api/src/customers/mail.ts
- apps/api/src/config/env.ts
- .env.example
- apps/api/src/notifications/channels/__tests__/m365.test.ts
- apps/api/src/notifications/__tests__/config.unit.spec.ts
- specs/10-notifications.md

interfaces:

- `sendViaGraph(config, mail, fetchImpl?)` — token (client credentials) + `sendMail`
- `EmailConfig.transport: 'smtp' | 'm365'`, `tenantId`, `clientId`, `clientSecret`
- `kindRules.email` — required keys depend on `config.transport`
- env: `M365_TENANT_ID`, `M365_CLIENT_ID`, `M365_CLIENT_SECRET`

## Task

The office runs on Office 365; basic auth for SMTP ends in December 2026
(ADR-0069).

1. `env.ts` / `.env.example`: the three `M365_*` keys, empty by default.
2. `channels/m365.ts`: token request (`login.microsoftonline.com/{tenant}/oauth2/v2.0/token`,
   scope `https://graph.microsoft.com/.default`), short in-memory token cache until
   expiry, `POST /users/{from}/sendMail` with the HTML body and the recipients;
   Graph/token errors → `EmailError` with the codes of ADR-0069 §6; the secret never
   in a message.
3. `email.ts`: `sendEmailNotification` dispatches on `config.transport` (default
   `smtp`); the rendering of text/HTML stays shared.
4. `config.ts`: the `transport` key, the environment fallback, required keys per way,
   the channel fingerprint includes the way and the tenant.
5. `customers/mail.ts`: reads the settings through the same resolver and sends
   through the same function (no second reader).
6. Tests: Graph adapter with an injected `fetch` (token, send, 401/403/404, secret
   not leaked), config rules per way, default stays `smtp`.
7. `specs/10-notifications.md` §11.5a: the two ways.

## Non-goals

- No UI (WP-M48-02), no SMTP with XOAUTH2, no interactive login.
- No change of templates, recipients or the outbox.

## Acceptance

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run test:run
npm run i18n:check
npm run wp:check
```

## Handoff

- Files changed: `channels/m365.ts` (new), `channels/email.ts`, `channels/index.ts`,
  `config.ts`, `customers/mail.ts`, `config/env.ts`, `.env.example`, specs §11.5b, tests.
  `index.ts` was added to `files-write` (registry check and `emailEnvironment` read the keys).
- Interfaces added: `sendViaGraph`, `GraphError`, `emailUsable`, `EmailConfig.transport`.
- Verified: typecheck, lint (0 errors), i18n:check, API unit and integration tests of
  notifications/customers/settings against a local PostgreSQL 16. Not verified against a
  real Microsoft 365 tenant.
- Decided: `saveToSentItems` is `false`, so the sender mailbox is not filled.
- Follow-up WP: WP-M48-02
