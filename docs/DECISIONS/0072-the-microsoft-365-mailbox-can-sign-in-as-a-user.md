# ADR-0072: The Microsoft 365 mailbox can sign in as a user — the delegated way

- Status: accepted
- Date: 2026-12-02
- Stakeholders: office, administration
- Amends: ADR-0069

## Context

ADR-0069 sends over Microsoft Graph with the client-credentials flow, which needs the
**application** permission `Mail.Send`. The first test in a tenant answered 403: the
permission of the app registration was only **delegated**, and a tenant may not grant
the application permission at all. A delegated permission needs a signed-in user —
the client-credentials flow cannot use it.

## Decision

1. **`config.authMode`** of the Microsoft 365 way is `app` (default, ADR-0069) or
   `delegated`.
2. **`delegated` signs in once with the device code flow.** The admin starts it on
   `/admin/email`, opens the page of Microsoft, types the code and signs in. No
   redirect URI and no browser callback are needed; the server polls until it holds a
   refresh token. The app registration needs „Allow public client flows“.
3. **The refresh token is the write-only secret** of the e-mail channel — the same
   column as the client secret of the `app` way, never in an answer or log. The server
   exchanges it for access tokens (`grant_type=refresh_token`, scope
   `Mail.Send offline_access`) and keeps a rotated token (best effort: the old one
   stays valid, a failed write never fails a send).
4. **The sender is the signed-in account** (`POST /me/sendMail`); `from` is set to
   the mailbox at sign-in and shown read-only. Sending as another mailbox
   (`Mail.Send.Shared`) is not part of this decision.
5. **A secret belongs to its way.** Changing `authMode` without typing a new secret
   drops the stored one; the environment fallback `M365_CLIENT_SECRET` never serves
   the delegated way.
6. **Two routes:** `POST /api/v1/admin/channels/email/m365/login` starts, `…/login/poll`
   asks once; both need `notification.write`. The device code stays in the memory of
   the server (one pending sign-in).
7. New codes with texts: `m365_login_expired`, `m365_forbidden_delegated`,
   `m365_login_start_failed`, `m365_login_expired_code`, `m365_login_declined`,
   `m365_login_failed`, `m365_login_no_refresh`.

## Alternatives

- **Authorization code flow with a redirect.** Rejected: a redirect URI per
  installation, a callback route and state handling; the device code needs none.
- **Resource owner password flow.** Rejected: no multi-factor, deprecated by Microsoft.
- **Only the application permission.** Rejected: not every tenant grants it.

## Consequences

- The mails go out in the name of one person; if the account is disabled, the password
  changes or the refresh token lapses (90 days without use), the admin signs in again —
  the page and the error text say so.
- A single server instance holds the pending sign-in; a second API replica would need a
  shared store.
