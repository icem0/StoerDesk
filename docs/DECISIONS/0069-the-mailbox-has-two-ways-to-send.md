# ADR-0069: The mailbox has two ways to send — SMTP or Microsoft 365 over Graph

- Status: accepted
- Date: 2026-12-01
- Stakeholders: office, administration
- Amends: ADR-0009, ADR-0046

## Context

Exchange Online switches off password login (basic authentication) for SMTP AUTH
at the end of December 2026 for existing tenants; new tenants never get it.
Mail from StörDesk to Microsoft 365 over `SMTP_USER`/`SMTP_PASSWORD` then fails
with `550 5.7.30 Basic authentication is not supported for Client Submission`.
SMTP stays available only with OAuth 2.0 (XOAUTH2). The office runs on
Office 365 and the mailbox is the only channel without which the registration of
the customer portal does not work (ADR-0054).

## Decision

1. **The administration chooses the way to send** (`config.transport`):
   `smtp` (default, the behaviour of today) or `m365`.
2. **`m365` sends over Microsoft Graph** (`POST /users/{sender}/sendMail`), not
   over SMTP with XOAUTH2. The app registration needs the application
   permission `Mail.Send` with admin consent; no PowerShell is required. The
   token comes from the `client_credentials` flow (scope
   `https://graph.microsoft.com/.default`) — no interactive login, no refresh
   token, no redirect URI.
3. **Settings of `m365`:** `tenantId`, `clientId`, the sender mailbox (`from`)
   and the write-only client secret (`secret` of the row, ADR-0005 rule).
   Environment fallback: `M365_TENANT_ID`, `M365_CLIENT_ID`,
   `M365_CLIENT_SECRET`.
4. **One send function.** `sendMail(transport, message)` serves the notification
   adapter and the mails of the customer portal (`customers/mail.ts`); no second
   reader of the settings remains. The row wins over the environment (ADR-0046).
5. **What a channel needs depends on the way:** `smtp` needs `host`, `from`;
   `m365` needs `tenantId`, `clientId`, `from` and the secret.
6. **Plain errors.** Graph and token errors become machine codes
   (`m365_auth_failed`, `m365_forbidden`, `m365_sender_unknown`, …) with texts
   in `settings.json`; the secret is never part of a message or log.
7. **Hardening hint, not code.** The admin help recommends an Exchange
   `ApplicationAccessPolicy` that limits the app to the sender mailbox.

## Alternatives

- **SMTP with XOAUTH2.** Rejected: needs the Exchange service principal and
  mailbox rights in PowerShell, and fails with 535 5.7.3 in many tenants.
- **Authorization-code flow (a user signs in).** Rejected: a redirect, refresh
  tokens and a person whose account sends the mail; the server needs none.
- **Only a documented re-enabling of basic auth.** Rejected: a stopgap, the
  final removal is announced for 2027.

## Consequences

- No new dependency: token and send are two `fetch` calls like the other
  HTTP adapters.
- Microsoft 365 only; Exchange on premises keeps the SMTP way.
- Phishing/impersonation risk of `Mail.Send` without a policy is named in the
  help text of the page.
