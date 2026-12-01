# ADR-0070: The Microsoft 365 mailbox can send as a signed-in user (delegated)

- Status: accepted
- Date: 2026-12-01
- Stakeholders: office, administration
- Amends: ADR-0069

## Context

ADR-0069 sends over Graph with the **application** permission `Mail.Send`; that
needs an administrator who grants consent. Some installations have no such
administrator. The **delegated** permission `Mail.Send` needs no administrator
in most tenants: the user consents himself.

## Decision

1. `config.m365Auth` chooses the permission of the app: `application` (default,
   ADR-0069) or `delegated`.
2. The delegated way signs in **once** with the device code flow: no redirect
   address, no client secret. The app registration must allow public client
   flows and carry `Mail.Send` as delegated permission.
3. The refresh token is the write-only `secret` of the row; the account of the
   sign-in is `config.account` and becomes the sender (`config.from`). Mails go
   over `POST /me/sendMail`. Microsoft rotates the refresh token: every refresh
   writes the new one back to the row.
4. The proof of the mailbox (WP-M48-03) uses the account instead of a digest of
   the secret for this way, so the rotation never voids it; a new sign-in
   withdraws it, and a test send must prove the connection again.
5. The pending device code lives in the memory of the server only.

## Consequences

- Mails come from the mailbox of the signed-in user; if his account is disabled
  or the sign-in expires the mailbox answers `m365_signin_expired` and the
  administration signs in again.
- Routes: `POST /api/v1/admin/channels/email/m365/signin` and
  `…/signin/complete` (permission `notification.write`).
