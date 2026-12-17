# Security Policy

## Reporting a vulnerability

Please do **not** use public issues for security vulnerabilities.

Report privately instead:

- e-mail the operator of the StörDesk instance you are affected by (the address is
  part of the deployment or the imprint of that instance), or
- open a private vulnerability report on GitHub when the repository you are
  reporting against has enabled it.

Please include:

- the affected component (web, API, Compose setup),
- a description and the steps to reproduce,
- the possible impact,
- any known workaround.

We confirm receipt, keep you informed about the status of the fix and disclose it
after release.

## Supported versions

| Version           | Supported |
| ----------------- | --------- |
| `main`            | yes       |
| released `v0.0.x` | no        |

## Notes for operators

- `SESSION_SECRET` must be set in production: the API refuses to start with the
  development default value.
- Never commit `.env`; `.env.example` is the template.
- No personal data in logs (Pino, structured, `{ code, params }` errors).
- The report form and the printed stickers carry the 112 notice — it must never be
  removed (see `README.md` and `specs/06-report-form.md`).

## Sessions and remembered devices

- A login is a random 256-bit token in an `HttpOnly` cookie (`Secure` behind HTTPS, `SameSite` configurable); only its SHA-256 hash is stored.
- Sliding session: each use restarts the idle lifetime (`SESSION_TTL_HOURS`, default 720 h = 30 days) and refreshes the cookie. The row is only written when less than half of the lifetime is left.
- Absolute cap: `SESSION_MAX_AGE_DAYS` (default 365) after the login, a new login is required whatever the activity, so a stolen cookie cannot live forever.
- Revocation: logout ends the one session; `POST /api/v1/auth/logout-all` ends all sessions (all remembered devices) of the account; a password change or reset also ends them; deactivating an account invalidates its sessions at once.
- Trade-off: a longer lifetime widens the window of a stolen device or cookie. Mitigations are the hashed storage, the absolute cap and the revocation above. Operators can lower both values.
