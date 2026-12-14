# ADR-0086: The public write paths share one brake

- Status: accepted, amends ADR-0054 and the throttle of WP-M2-07
- Date: 2026-12-11
- Stakeholders: office, the reporter of a QR report, the customer of the portal

## Context

`POST /api/v1/public/auth/register` and `POST /api/v1/public/auth/password-reset`
are the second group of unauthenticated write paths of the API. Each accepted
request writes an account row **and** starts an outgoing mail
(`sendRegistrationMail`), so the two routes are an account-farming and mail-send
vector of the installation. Their only brake was the Fastify limit of five
requests per minute and IP.

The report path of §7.6 has a machinery that is a decade of design thicker: one
append-only throttle table counts the attempts over a ten-minute window per IP
**and** per shared dimension, a hidden honeypot field flags a bot, and above the
suspicion threshold the caller has to answer a solved Altcha challenge. §19.12
already says the routes of the customer are "limited like the login (5/min
per address and per IP)" — the per-address dimension was never built.

The live stack showed the door is open: `GET /api/v1/public/auth/registration`
answers `{"available":true}` and the registration of the portal is switched on.

## Decision

1. **One brake, one store.** The two write routes of the customer count their
   attempts in `report_throttle` next to the report path. The stack has no
   cache and no Redis (`PLAN.md` §4), so an append-only table stays the only
   store every API instance shares, and the table gets one dimension column per
   route: `qr_token` (report) and `account` (portal). A route that has no QR
   token leaves that column empty.
2. **The account dimension is a hash.** The row stores the SHA-256 hex of the
   address the schema already normalised — never the address, never a name
   (§19.12). The rows of the throttle are a counting store: no answer, no log
   line and no audit entry reads them back.
3. **The honeypot rides the same envelope.** Both request schemas carry the
   hidden `website` field and the optional `verification` of
   `altchaVerificationSchema`, the same two fields §7.6 put on the report. A
   filled honeypot is refused **silently**: the answer stays the answer of a
   human, so the bot cannot tell that it was caught, and the installation
   writes nothing and sends no mail.
4. **Above the threshold a proof is demanded.** A suspicious attempt (more than
   three in the window per IP or per account) that carries no verified Altcha
   payload answers `400 captcha_required`; the client fetches
   `POST /api/v1/public/altcha/challenge` and retries. The challenge route and
   the widget of the web app stay the ones of the report form — no new route,
   no second captcha system.
5. **Without a configured captcha a suspicious attempt is refused.** The report
   path can store a suspicious report and mark it `suspected_spam` for the
   office. A registration has no such place, and an account the office never
   confirmed would only add a mail send: the attempt is refused with
   `409 registration_suspicious` / `409 password_reset_suspicious` and nothing
   is written. An installation that wants the captcha configures
   `ALTCHA_SECRET`.

## Consequences

- Migration `0094` drops the `NOT NULL` of `report_throttle.qr_token` and adds
  the nullable `account` column with its index.
- The IP dimension is shared: a caller who hammered the report form inside the
  window is suspicious at the portal as well. That is deliberate — one
  installation, one ten-minute window, one office IP.
- A legitimate caller who already made four public writes inside the window
  sees the captcha or, when the installation has none, the refusal and waits.
  The window is ten minutes.
- `ReportAttempt` of `spam.ts` gains the optional `account` dimension, and
  `recentReportCount` counts over the dimensions a route has.
- The customer portal gets four machine codes of its own in the two locales:
  `captcha_required`, `registration_suspicious`, `password_reset_suspicious`
  and the hint of the widget.
