# Security-Audit — Procedure & Coverage

Location-share follow-up: 2026-12-17 (WP-M71-08 … 08d). Two routes join the table behind
`ticket.location`: `POST /api/v1/tickets/:ticketNo/location/track` and
`POST /api/v1/tickets/:ticketNo/location/stop`. Both act only on the **own** running location
history of the signed-in user (the service selects by ticket **and** user), answer
`409 location_track_closed` otherwise and carry the same body checks as the share route. The action
`request_location` no longer names a target: the request is written for the presser only, so no
colleague can be asked or notified by somebody else. The capability of the public tiles of a fixed
point lives one hour and is signed fresh on every load. No coordinate enters a log line or the
protocol (the protocol names the start and the end of a history). No new finding.

Position-sharing pass: 2026-12-17, diff `ebf09cb5..3378c322` (phase 71, WP-M71-01 … WP-M71-07 —
the action `request_location`, the condition `assignedToMe`, the answer of the colleague, the map of
the instance, the public view, the deadline and the position in a comment) — areas A and B
re-checked in full, C–K re-checked for the files the diff touched.

The route table gains five rows: `GET /api/v1/tickets/:ticketNo/location` behind `ticket.read`,
`POST /api/v1/tickets/:ticketNo/location/share` and `POST /api/v1/tickets/:ticketNo/location/decline`
behind the new permission `ticket.location` (the right to share **his own** position; the roles
`admin`, `office` and `oncall` carry it, the role `customer` never) and
`GET /api/v1/maps/tiles/:z/:x/:y.png` behind `ticket.read` — plus one public row
`GET /api/v1/public/map-tiles/:capability/:z/:x/:y.png`: a capability route without a session and
without a permission. Its key is the HMAC of the ticket over `SESSION_SECRET`, bound to the deadline
of the visibility of the position, compared with `timingSafeEqual`. Every failure of the route — a
malformed, a forged or an expired capability, a ticket without a visible position and a tile outside
the window around the position — answers the same `404 tile_capability_invalid`, so the route is no
oracle for the existence of a ticket or for a position, and it serves only the tiles around the
visible position of that one ticket: a capability is no open tile proxy for the internet.

The share of a position is bound to the colleague of the request: another colleague gets
`403 forbidden`, a closed request `409 location_request_closed`, and the numbers of the body pass
the zod contract (latitude −90…90, longitude −180…180, an accuracy between 0 and 10 000 metres)
before anything is written. A position is personal data of a colleague: it rides on the answer of
the ticket and on the public page **only while it is visible** (`visible_until`), the public
answers send `cache-control: no-store`, and the position never reaches the CSV exports, the
statistics, the webhooks, the messages or the public history. The history of the ticket names the
colleague and the time — never the position.

No log line of the diff carries a coordinate, a name, a token or an address: the framework writes
no request line for the public tile route (the `LogController` of the server), so the capability in
the path never reaches the log of the process, and the protocol of the instance records the route
pattern and never the URL. The migration `0104` is literal DDL without a request value, every value
of the new services is bound through drizzle (no SQL template, no interpolation), the address of the
tile source is never taken from the request, and the CSP of the app stays `default-src 'self'` — the
tiles stay same-origin, so the tile server never sees the address of the reader. `SESSION_SECRET` is
the HMAC key of the capability and is never answered, logged or stored in a row. No dependency
changed in the diff; `npm audit --omit=dev` reports the same 2 advisories in the tree
(`cross-spawn` 7.0.6 critical, `semver` 7.8.5 moderate). No new finding.

Erste Durchgang: 2026-11-06, HEAD `1ff37b1fefca1a1549ee3a090517d6ab66a4eaf7`.

Repeat pass: 2026-11-09, diff `1ff37b1f..6351037` (181 files) — areas A and B in full,
areas C–K for the changed files. The findings of that pass live in
`.security/findings.md` (gitignored).

Closure pass: 2026-11-09, diff `6351037..249c8a0` (13 commits, WP-M9-26 … WP-M9-38) —
areas A and B re-checked in full (91 routes, no new route in the diff), C–K re-checked
only for the files the diff touched. Every finding SEC-004 … SEC-020 of the repeat pass
now resolves against a shipped fix; `.security/findings.md` carries the FIXED status.

Design pass of phase 50: 2026-12-02, diff `551c1b34..` (WP-M54-01 … WP-M54-06) —
areas A and B re-checked in full: two new routes, `GET /api/v1/settings/notifications/colors`
(session only, answers three colours, `401` without a session) and `PUT` of the same path
(`settings.write`, body parsed by `notificationColorsSchema`, hex values only). C–K
re-checked for the touched files: migration `0072` adds two nullable `text` columns with a
`CHECK` on the hex form; the pool and stage writes bind the colour through Drizzle after the
Zod hex check; the branding row takes a background colour and a gradient color validated as
hex, a gradient kind from an enum and an app icon that must be a `data:image/png` URL of at
most 200 kB whose bytes are a PNG (`detectImageType`, like the logo, SEC-019). The shell
renders the colours only as CSS custom properties and the icon only as a `link href` of a
data URL. No log line, no contact value. No new finding.

Ticket-number-counter pass: 2026-11-18, diff `efb7e2b1..` (WP-M14-129a, the
database layer of the year-free ticket number) — areas A and B re-checked in
full (the route table is unchanged, the diff adds a migration, the Drizzle
mirror and the ticket-tables integration spec), C re-checked for
`apps/api/src/db/migrations/0048_ticket_no_counter_global.sql`,
`apps/api/src/db/schema.ts` and
`apps/api/src/db/__tests__/ticketTables.integration.spec.ts`: the migration is
literal SQL without a request value, `next_ticket_no()` allocates over the
constant key `global` and returns `ST-` plus the counter, the Drizzle mirror
binds no new value and the spec writes the mock number `ST-1999-0001` and the
allocated ones only; H re-run (`npm audit --omit=dev` reports 4 advisories in
`@fastify/static` and its transitive `glob`/`minimatch`, no dependency changed in
this diff — the finding is open in `.security/findings.md`); K re-checked: no
log line added, no contact value, no IP. No new finding of the diff itself.

CSV-import pass: 2026-11-10, diff `6a94e62..` (WP-M10-12, 5 files) — areas A and B
re-checked in full (still 91 routes, the package adds a service and shared contracts
only, no route), C–K re-checked for `apps/api/src/objects/import.ts`,
`packages/shared/src/schemas/object-import.ts` and `packages/shared/src/schemas/index.ts`:
the byte and row limits are enforced before parsing, the object-number lookup reads
only the object numbers of the file through `lower(object_no)` with drizzle-bound
values, every row passes through the existing create-object contract and the commit
runs in one transaction with per-row `{ code, params }` errors. No new finding.

CSV-route pass: 2026-11-10, diff `b087bd2..6087bd4` (WP-M10-13, 3 Dateien + die
Versionfile) — areas A and B re-checked in full (93 routes: the package adds
`POST /api/v1/objects/import` and `POST /api/v1/objects/import/preview`, both with
the `object.import` preHandler, no public capability and no bearer scope; die
guard answer `401 session_invalid` before `403 forbidden`), C–K re-checked for
`apps/api/src/objects/import-routes.ts` and `apps/api/src/index.ts`: the request
body passes through `objectImportRequestSchema` before anything is read (die
`csv` string is length-bound, an unknown mapping target is rejected with the
field path `mapping.<header>`), no value is interpolated into SQL there (the
service of WP-M10-12 binds its values through drizzle) and neither answer noch
log carries contact data or a token. No new finding.

Retention pass: 2026-11-10, diff `7349e01..` (WP-M10-15, two new modules, the
server registration and the version file) — areas A and B re-checked in full (still
93 routes: the package adds no route and no capability, the retention run is a
scheduled process started only from the direct API start, so no client input reaches
it), C–K re-checked for `apps/api/src/jobs/privacy-retention.ts`,
`apps/api/src/settings/privacy.ts` and `apps/api/src/index.ts`: every window
comparison, update and delete binds its values through drizzle (no SQL
interpolation, the batch ids come from the same select that carries the where clause),
the photo path is resolved against `UPLOAD_DIR` and a path that escapes the volume is
never touched, a missing file never fails the run and never reveals its name, stored
retention values are accepted only as whole months of one or more (a malformed row
falls back to the 24-month default), and both the job log and the settings module
carry aggregate counters, machine keys and setting keys only — no ticket number, no
name, no phone number, no e-mail and no IP. No new finding.

Privacy-routes pass: 2026-11-10, diff `28852ee..` (WP-M10-16, two new modules, the
server registration and the version file) — areas A and B re-checked in full (95 routes:
the package adds `GET /api/v1/privacy/tickets/:ticketNo/export` and
`POST /api/v1/privacy/tickets/:ticketNo/erase`, both with the `user.write`
preHandler, no public capability and no bearer scope, so the guard answers
`401 session_invalid` before `403 forbidden`) — the route table gained those two rows;
C–K re-checked for `apps/api/src/privacy/routes.ts`,
`packages/shared/src/schemas/privacy.ts` and `apps/api/src/index.ts`: the
`ticketNo` path parameter is format-validated by `ticketNoSchema` before it is used
(SEC-015 class), the request body passes through `personalDataEraseRequestSchema` with
a trimmed 5–1000-character bound before anything is written, every lookup and update
binds its values through drizzle, the export answers no `status_token` and no event
payload (the erasure payload carries the reason length only, never the reason text), the
erased event is inserted (never updated or deleted) so the append-only trigger keeps it,
the idempotency probe reads the same event type in the same transaction and neither the
answer nor a log line carries a contact value. No new finding.

Findings never live in the repository. They go into **`.security/findings.md`**
(gitignored via `.gitignore` line `.security/`). Tracked files, commit messages and
work-package titles never carry the location or description of an open gap.

Workflow-polish pass: 2026-12-02, diff `9aa8b88..c5ee9ade` (WP-M50-01, WP-M50-02) —
areas A and B re-checked in full: no route added or removed, `PUT
/api/v1/escalation/stages` and `PUT /api/v1/escalation/config` keep
`settings.write`, the ticket detail keeps its guard. C re-checked for
`0072_escalation_stage_condition.sql` (literal DDL), `escalation/config.ts`
(the stage condition is parsed by the shared zod contract with the depth and
leaf limits of §7.4 before it is written; `toStatus` is checked against the
stored statuses, WP-M68-01), `escalation/actions.ts` (the event type written by a stage move
comes from the stored `reached_by` filtered by `isWorkflowEvent`, never from the
request) and `tickets/detail.ts` / `tickets/escalation.ts` (bound Drizzle
queries by ticket id). E: an internal note is an `internal_comment`, which the
customer portal already filters. K: no log line added. No new finding.

Stage-order pass: 2026-12-03, diff `879b865e..` (WP-M52-03) — areas A and B
re-checked in full: no route added or removed, `PUT /api/v1/escalation/stages`
keeps `settings.write` and its zod contract (at most 20 stages, key pattern,
position 1–20). C: the shared chain check drops only the comparison of a
stage's position with its predecessor's; unique keys, an existing predecessor,
one start stage, no cycle and the event allowlist stay, and the start stage
still cannot be removed or demoted. The page renders the stage ID as text.
No new finding.

One-rule pass: 2026-12-03, diff `be746e08..` (WP-M52-04) — areas A and B re-checked in full: no route added or removed, `PUT /api/v1/escalation/config` and `PUT /api/v1/escalation/stages` keep `settings.write`. C: `0085_one_rule_per_stage.sql` is literal DDL/DML without input; `escalation/config.ts` refuses a second rule of a stage before anything is written (`ensureStageRules` inserts only constants and stage keys already stored), the rule key is derived by the server. No new finding.

Assign pass: 2026-12-03, diff `8afac986..` (WP-M52-05) — areas A and B re-checked: no route added or removed, the escalation routes keep `settings.write`. C: `0086_one_assign_action.sql` is literal DML without input; the target of an `assign` action is still validated against stored pools, groups and active users before it is saved. No new finding.

Pentest pass of the live deployment: 2026-12-11, base `3324ec28` (stoerdesk.sa-ma.online walked with plain requests plus the repo areas A, B, D, E, H and K) — A and B: the public answers stay capability-token routes, the guarded routes still answer `401 session_invalid` before any body is read, the test probe routes of §3.7 are not registered in the production image, no foreign `Origin` gets an `Access-Control-Allow-Origin`, and the public Swagger surface at `/api/docs` and its static handler are re-checked against the dependency advisories of area H. C: the path parameters of the public routes answer `400 invalid_request` with the field path before anything is read. D and E: the answers of the application itself and the answers of the API are compared header by header, and an unknown route is compared against the error contract of §3. H: the production dependency tree of the API is re-audited. K: the adapter and drain log lines of the notification channels are re-read. Four findings are recorded in `.security/findings.md` (SEC-023 … SEC-026); SEC-023, SEC-024 and SEC-026 ship with this pass next to the older SEC-021 and SEC-022, and SEC-025 stays open because its fix changes the contract of §19.3/§19.4 and needs a decision record first. SEC-001, SEC-004, SEC-005 and SEC-015 show no regression on the live stack.

Portal-brake pass: 2026-12-11, diff `f2c55d27..` (WP-M61-01, ADR-0086 — the migration `0096`, the throttle of `spam.ts`, the two write routes of the portal, the shared request schemas, the portal page and the two locales) — areas A and B re-checked in full: the route table is unchanged, the two write routes of the portal stay public capability routes without a session and keep their `publicRateLimit()` config, the challenge route of WP-M2-07b is reused and gains no route of its own, and the three new answers (`400 captcha_required`, `409 registration_suspicious`, `409 password_reset_suspicious`) are error-envelope machine codes answered before anything is written. C: migration `0096_public_attempt_dimensions.sql` is literal DDL without a request value, and the account dimension of an attempt is hashed before it enters the insert of `reportThrottle` and every window count reads it under a drizzle-bound `eq` — no query holds an address. D: the portal page renders an invisible honeypot input without a label and the texts of the two locales; the solved Altcha payload stays inside the browser and no token, secret, cookie or capability value enters the DOM. E: the answers of the two routes stay the error contract of §3.7 and the availability answer and the token answer keep `cache-control: no-store` (SEC-026). F: `ALTCHA_SECRET` is read from the environment and handed to `verifyAltchaPayload` — it is never answered, never logged and never stored in a row. H re-run (`npm audit --omit=dev` reports 0 advisories in root, `apps/api`, `apps/web` and `packages/shared` — no dependency changed in this diff, and the advisories of SEC-022 are gone since the `@fastify/swagger-ui` bump of the pentest pass installed `@fastify/static` 10.1.2) and K re-checked (the four new `log.warn` lines carry the machine codes `registration_honeypot`, `registration_suspicious`, `password_reset_honeypot` and `password_reset_suspicious` only — no address, no name, no IP; the new specs use TEST-NET-3 addresses, mock `example.org` emails and a mock website URL only). SEC-025 moves to fixed in `.security/findings.md`; no new finding.

## Run procedure
Comment pass: 2026-11-10, diff `979f19e..` (WP-M5-17, WP-M5-18, the two web modules
and the two locale files) — areas A and B re-checked in full (still 95 routes: the
packages add no route, no capability and no bearer scope, so the guard answers are
unchanged), C re-checked for the two changed web modules (the comment text is rendered
as text by React and never assembled as HTML, the dialog only displays what the field
holds) and D re-checked for `apps/web/src/sw.ts`, `apps/web/src/lib/sw-routes.ts` and
`apps/web/src/features/tickets/ticket-detail-page.tsx`: the write route matches only
`<api-base>/v1/tickets/<no>/<action>` (the public report and comment routes stay
outside), the invalidation deletes the cached copy of the written ticket from the
`internal-tickets` cache and touches no other cache, and the sign-out clear of that
cache stays the only place that empties it. No new finding.

Comment pass: 2026-11-12, diff `d9f7628..` (WP-M12-02, `apps/api/src/tickets/workflow.ts`
and the new `workflow-columns.integration.spec.ts`) — areas A and B re-checked in full
(the WP adds no route, no capability and no bearer scope, so the guard answers are
unchanged), C re-checked for `workflow.ts`: the added `work_order_type`/`work_order_number`
columns take the strings of the request payload only after the route's zod schema
(`type` ≤ 40, `number` ≤ 60 characters) and a `typeof` guard, and drizzle binds every
value — no SQL interpolation, no LIKE, no HTML assembly; the timestamps are derived on
the server, never read from the body. K re-checked for the new test: it writes one
throwaway user with a `randomUUID()` e-mail and no contact data, and the runner's log
lines stay code-level. No new finding.

Channel-config pass: 2026-11-12, diff `2fbdf80..` (WP-M14-04 — the schema, migration
`0033_notification_channel_config.sql`, the new config service and its unit test) —
areas A and B re-checked in full (no new route, no new capability, no bearer scope:
the package only adds table columns and a service), C–K re-checked for
`apps/api/src/db/schema.ts` and `apps/api/src/notifications/config.ts`: the service
runs one schema-bound select without any client input or value interpolation, the
write-only secret of a row only decides `secretSet` and never enters the answer, a
log or an event payload (ADR-0005 rule), and the unit test carries mock values
without contact data. No new finding.

Send-view pass: 2026-11-13, diff `a4e0d4f..` (WP-M14-22 — web UI only: the new
`ticket-send-page.tsx`, the detail header icon, the client route table, the
locales and the header test) — areas A and B re-checked in full (no new API
route, no new capability, no bearer scope: the client route `/tickets/:ticketNo/send`
stays behind `RequireSession` in the `App` shell), C–K re-checked for the touched
files: the `mailto:` subject and body only interpolate ticket fields the user
already sees and pass through `encodeURIComponent`, the deep link carries the
ticket number not a token, no SQL, no upload path and no log line is touched
and the locales hold no contact data. No new finding.

HTML-copy pass: 2026-11-13, diff `5b5c43f..` (WP-M14-34 — web UI only: the
copy button of the prepared send view, the clipboard helper and the locales)
— areas A and B re-checked in full (no new API route, no new capability: the
client route `/tickets/:ticketNo/send` is unchanged), C–K re-checked for the
touched files: the clipboard write copies only the rendered ticket block the
user already sees (selection copy first, `ClipboardItem` fallback), no
secret, token or cookie enters the clipboard, no new sink for foreign input
and no log line is touched; the removed `mailto:` body and its `email.*`
locales are gone. No new finding.

Telegram-linking pass: 2026-11-13, diff `7430de2..` (WP-M14-09 — the new linking
module, two session routes in `apps/api/src/notifications/routes.ts`, the shared
contracts and the unit test) — areas A and B re-checked in full (the package adds
`POST /api/v1/notifications/accounts/telegram/code` and
`POST /api/v1/notifications/accounts/telegram`, both guarded by the session only
— `401 session_invalid` without one, no permission key and no bearer scope; the
one-time code is bound to the session user and a foreign user is refused), C–K
re-checked for `apps/api/src/notifications/telegram-linking.ts`,
`apps/api/src/notifications/routes.ts` and `packages/shared/src/schemas/notification.ts`:
the redeem body passes through `redeemTelegramLinkCodeRequestSchema` (trimmed,
1–64 characters) before anything is read, the six-character code comes from
`node:crypto`'s `randomInt` over an unambiguous alphabet, the settings row
`notifications.telegram.code` is write-only and never answered, the Bot API URL
carries the token only in the request itself — a non-ok answer, an unreachable
bot and an invalid JSON answer become typed errors with the status or fixed
English text only, so the token never enters an answer, a log or an error
message (§11.13) — every settings and account write binds its values through
drizzle (the service of WP-M14-08), and the unit test carries a mock bot token
and mock users without contact data. No new finding.

Matrix-linking pass: 2026-11-13, diff `c65039c..` (WP-M14-11 — the new linking
module, the Matrix `POST` and the account `DELETE` in
`apps/api/src/notifications/routes.ts`, the shared contract and the unit test) —
areas A and B re-checked in full (the package adds `POST
/api/v1/notifications/accounts/matrix` and `DELETE
/api/v1/notifications/accounts/:channel`, both session-guarded only — `401
session_invalid` without one, no permission key and no bearer scope; the `DELETE`
predicate carries the session user id, so the account of another user can never
be removed), C–K re-checked for `apps/api/src/notifications/matrix-linking.ts`,
`apps/api/src/notifications/routes.ts` and
`packages/shared/src/schemas/notification.ts`: the body passes through
`matrixLinkingRequestSchema` (trimmed, length-bound) before anything is read, the
homeserver must be an https URL before the request and the access token travels
only in the `authorization` header of that one `whoami` request, a non-ok answer,
an unreachable homeserver and an invalid JSON answer become typed
`MatrixLinkingError`s carrying a status code or fixed English text only — the
token never enters an answer, a log or an error message (§11.13) — the verified
pair is stored via the drizzle-bound `storeAccount` of WP-M14-08 with the token
as the write-only secret and the answer reports `secretSet` only, and the unit
test carries mock tokens and mock users without contact data. No new finding.

WhatsApp-linking pass: 2026-11-13, diff `965c0e8..` (WP-M14-15 — the new linking
module, the WhatsApp `GET .../status` and `POST` in `apps/api/src/notifications/routes.ts`,
the own-channels section and the unit test) — areas A and B re-checked in full (the package
adds `GET /api/v1/notifications/accounts/whatsapp/status` and `POST
/api/v1/notifications/accounts/whatsapp`, both session-guarded only — `401
session_invalid` without one, no permission key and no bearer scope; the removal stays the
existing `DELETE /api/v1/notifications/accounts/:channel` whose predicate carries the session
user id, so the account of another user can never be removed), C–K re-checked for
`apps/api/src/notifications/whatsapp-linking.ts`, `apps/api/src/notifications/routes.ts` and
`apps/web/src/settings/notifications-page.tsx`: the bridge config is read from the row
`whatsapp` of `notification_channels` (public `config.baseUrl`, write-only `secret`) with the
`WHATSAPP_BRIDGE_URL` / `WHATSAPP_BRIDGE_TOKEN` environment fallback, the bearer travels only
in the `authorization` header of that one `GET /status` request, an unreachable bridge, a
non-ok answer and an invalid JSON answer all resolve to `{ connected: false, chats: [] }`
— never an error — the submitted `chatId` passes through a trimmed, length-bound zod schema
before anything is read and is stored only when the bridge names it (a chat the bridge does
not know is a `422 invalid_request`, nothing is written), the account is stored via the
drizzle-bound `storeAccount` of WP-M14-08 with `externalId` the chat id and no secret, no
value is interpolated into SQL, and neither the answer, a log nor the error text carries the
bearer (§11.13) — the PWA section renders bridge chats and the account with no contact data.
No new finding.

Preferences-routes pass: 2026-11-13, diff `5abab01..` (WP-M14-16 — the new preference
service, the two session routes in `apps/api/src/notifications/routes.ts`, the shared
contracts and the unit test) — areas A and B re-checked in full (the package adds
`GET /api/v1/notifications/preferences` and `PUT /api/v1/notifications/preferences`,
both session-guarded only — `401 session_invalid` without one, no permission key and
no bearer scope; the user id is taken from the session, never from the request, and is
part of both the read and the delete predicate, so the selection of another user can
never be read or replaced), C–K re-checked for `apps/api/src/notifications/preferences.ts`,
`apps/api/src/notifications/routes.ts` and `packages/shared/src/schemas/notification.ts`:
the `PUT` body passes through `updateNotificationPreferencesRequestSchema` (the seven
event types and the seven channel kinds as enums, max. 100 rows) before anything is
written, an unknown event type or channel is a `422 invalid_request` that writes nothing,
the delete and the insert bind their values through drizzle in one transaction (no SQL
interpolation), a repeated `(event_type, channel)` pair is written once, the selection
carries machine keys only — no secret, no name, no contact value — and the unit test
carries mock users and mock channels. No new finding.

ntfy-deep-link pass: 2026-11-13, diff `9718d1d..` (WP-M14-33 — the deep-link
derivation in `apps/api/src/notifications/routes.ts`, the web card
`apps/web/src/features/settings/NtfySubscription.tsx` and the two touched unit
tests) — areas A and B re-checked in full (no new route, no new capability, no
bearer scope: the existing `GET /api/v1/notifications/accounts/ntfy` stays
session-guarded only and takes the user id from the session, so the topic and
the host of another user can never be answered), C–K re-checked for the touched
files: the deep link `ntfy://<host>/<topic>` is derived from the configured
public server address with its scheme stripped — no credential, no token and no
account secret enters the answer, the QR payload or a log (§11.13, ADR-0005),
the route keeps an empty `GET` without parameters, no SQL, no path join and no
upload is touched and the tests carry mock hosts and mock users without contact
data. No new finding.

ntfy-recipients pass: 2026-11-14, diff `0ad3d06..` (WP-M14-45 — the new
`apps/api/src/notifications/receivers.ts`, the enqueue and the drain in
`apps/api/src/notifications/outbox.ts`, the `ticket.created` argument in
`apps/api/src/tickets/report.ts` and the two outbox specs) — areas A and B
re-checked in full (no new route, no new capability and no bearer scope: the
package changes only the send path of the existing report transaction and adds
no HTTP surface), C re-checked for the new query: the preference and account
values are bound through drizzle (no SQL interpolation; the event type is a
server-side constant), the recipient answer carries only the derived or stored
ntfy topic and never a secret, D and G are untouched (no path join, no upload),
and K re-checked for the touched files: the drain log still names aggregate
counters, the channel and the ticket number — never contact data or a token —
and `target.ntfyTopic` is the opaque topic of §11.3, not a contact value. The
integration probe uses mock topics only. No new finding.

ntfy-access-token pass: 2026-11-14, diff `eb3f6d7..` (WP-M14-51 — `apps/api/src/notifications/config.ts`, `verification.ts`, `routes.ts`, `outbox.ts` and their four unit specs) — areas A and B
re-checked in full (the package adds no route, no capability and no bearer scope: it
changes only how the existing admin test send, the verification code and the outbox
drain resolve their ntfy target), C re-checked for the touched files: no new select,
insert or interpolation — the access token is read from the already schema-bound `secret`
column and the `NTFY_TOKEN` env value and travels only as a config field, D and G
untouched, F re-checked: `NTFY_TOKEN` is an empty placeholder in `.env.example` and `.env`
stays gitignored, and the token is not in `channelConfigurationSchema`, so both
`channelConfigurationSchema.parse` and `channelConfigurationListResponseSchema.parse`
strip it from every answer (asserted by the new list test), H, I and J untouched, and
K re-checked for the touched files: the adapter log still names url, method, topic,
priority and the message text — never the header — and the error texts carry the
status code only, so the key appears in no log line, answer, event payload or error
message; the unit tests use the mock values `tk_row` and `tk_env`. No new finding.

ntfy-token-text pass: 2026-11-14, diff `2763026..` (WP-M14-52 — web only:
`apps/web/src/admin/channels-page.tsx`, the de/en `settings.json` and the page
test) — areas A and B re-checked in full (the package changes no route, no
capability and no guard), D re-checked for the page: the curl textarea and the
clipboard copy only assemble the public address, the topic and the literal
`$NTFY_TOKEN` — the stored key is never read by the page, so no secret enters the
DOM, the clipboard or the page state; the new hint is static text and renders the
`secretSet` boolean only, F re-checked: the new locale keys hold no key value, and
K re-checked: no log line is touched. No new finding.

ntfy-timeout pass: 2026-11-14, diff `c65ce2d..` (WP-M14-53 — `apps/api/src/notifications/channels/ntfy.ts`, its test and the de/en `settings.json`) — areas A and B
re-checked in full (no route, no capability and no bearer scope change), E re-checked
for the adapter: the publish request now carries `AbortSignal.timeout` (`NTFY_TIMEOUT_MS`,
overwritten by `NtfyConfig.timeoutMs`), so a server that accepts the connection but
never answers can no longer hold the drain worker or the admin test send open; an
aborted request ends as the machine code `http_timeout` and its message names the
deadline only, F and K re-checked: the added warn line carries the numeric `timeoutMs`,
the access token still enters no log line, no answer and no error text, and the new
locale keys hold no secret; C untouched (no query, no interpolation). No new finding.

Channel-status pass: 2026-11-14, diff `476adba..` (WP-M14-19 — `apps/api/src/notifications/routes.ts`,
`packages/shared/src/schemas/notification.ts`, `apps/web/src/admin/channels-page.tsx`,
`apps/web/src/settings/settings-page.tsx`, the de/en `settings.json` and `common.json` plus the
three touched tests) — areas A and B re-checked in full (the package adds exactly one route,
`GET /api/v1/notifications/status`, behind the `notification.read` `requirePermission`
preHandler: without a session the guard answers `401 session_invalid` before `403 forbidden`,
no public capability and no bearer scope; the route table gained that one row), C re-checked
for the touched query: the status route reuses `resolveChannelStatus` of WP-M9-05 — one
read-only aggregate `sql` template over the `outbox` table without any client input and
without value interpolation, the user id is never read from the request and the answer
carries channel names, counts and timestamps only, the new shared zod contract
`channelStatusListResponseSchema` binds that answer shape, D and G untouched (no token
storage, no path join), F re-checked: the new locale keys hold no secret and no contact
value, K re-checked: no log line is touched and the unit tests use the mock names `signal`
and `matrix` with mock ISO timestamps. No new finding.

Ticket-deep-link pass: 2026-11-15, diff `fe2d397..` (WP-M14-68 — `apps/api/src/notifications/channels/index.ts`,
`apps/api/src/notifications/outbox.ts` and `apps/api/src/notifications/__tests__/outbox-worker.unit.spec.ts`) —
A and B untouched (no route, no guard, no session or bearer handling changed), C re-checked for the touched
files: `ticketDeepLink` builds `<pwa-url>/tickets/<encodeURIComponent(ticket-no)>` from the `env.PWA_URL`
config value and the `ticketNo` of the stored outbox row — the ticket number is DB-bound, percent-encoded
into the path and never client-supplied, no `sql` template, no interpolation and no path join of an upload
changes, the adapters keep their signatures and add no payload field, D re-checked: the link is assembled
in the API drain, not in the PWA, G untouched (no upload path), F untouched (no new env key), K re-checked:
the link carries the ticket number only — never a `status_token`, never a credential, never contact data —
and enters no log line, the two new drain tests use the mock number `ST-2026-0001`. No new finding.

Readiness-allocation pass: 2026-11-15, diff `eb4744a..` (WP-M14-29 —
`apps/api/src/oncall/service.ts`, `apps/api/src/oncall/swaps.ts` and the new
`allocation-notifications.integration.spec.ts`) — areas A and B re-checked in full
(no route, no capability and no bearer scope added: the package only widens two
existing services and the outbox writes already owned by WP-M14-28, the routes of
`POST /api/v1/oncall/shifts`, the assign patch and the swap request stay the ones
of WP-M8-06/09 with their `oncall.plan`/`oncall.admin`/`oncall.swap` guards),
C re-checked for the two changed files: the new `assignedAnnouncementQueued` guard
and the enqueue calls bind their values through drizzle — the shift id comes from
the row the shift write returned, the event type is a server-side constant and no
request value reaches a `sql` template or an interpolation, the user ids of the
announcement are the session-bound actor and target ids the service already
validated against the pool members, D, E, F, G, H, I and J untouched (no frontend,
no outbound request, no new env key, no upload, no dependency, no compose or
workflow change), K re-checked for the touched files: no log line is added, the
`target` jsonb of a readiness row carries pool name, the two UTC timestamps, the
state and the shift id only — no name, no contact value, no secret — and the new
integration test writes throwaway users with `example.org` addresses and mock
channels only. No new finding.

Confirm-draft pass: 2026-11-15, diff `68cded7..` (WP-M14-30 —
`apps/api/src/oncall/confirm.ts`, `apps/web/src/features/oncall/my-shifts-page.tsx`
and the extended `apps/api/src/oncall/__tests__/confirm.integration.spec.ts`) — areas
A and B re-checked in full (no new route, no new capability and no bearer scope: the
confirm and decline routes stay the existing `POST /api/v1/oncall/shifts/:id/{confirm,decline}`
behind their `oncall.confirm` preHandler with the service-level owner/admin check, so the
route table gains no row), C re-checked for `confirm.ts`: the change widens one in-memory
state set (`CONFIRMABLE_STATES` now holds `DRAFT` and `PLANNED`), it adds no select, insert
or interpolation and the shift update plus the `confirmed` event write stay drizzle-bound in
one transaction, D re-checked for the web page: the `DRAFT` branch only decides whether the
existing confirm button renders — the request, the offline queue and the rendered state
labels are unchanged and carry no value beyond what the user already sees, K re-checked for
the touched test: the new shift fixtures use `example.org` addresses and mock pool names,
the new `clientUuid` is a mock UUID literal and no log line is touched. No new finding.

Status-admin pass: 2026-11-15, diff `aeab3ba..` (the key-format repair of WP-M14-35 and
WP-M14-36 — `apps/api/src/db/migrations/0040_ticket_status_key_format.sql` plus its
journal entry, `apps/api/src/db/schema.ts`, `apps/api/src/tickets/status-service.ts`,
`apps/api/src/tickets/status-routes.ts`, the registration in `apps/api/src/index.ts`,
the shared status contracts in `packages/shared/src/schemas/ticket.ts` and the new
`apps/api/src/tickets/__tests__/status-management.integration.spec.ts`) — areas A and B
re-checked in full (the route table gains four rows: `GET /api/v1/admin/statuses` behind
the `settings.read` preHandler and `POST /api/v1/admin/statuses`, `PATCH` and `DELETE`
`/api/v1/admin/statuses/:key` behind `settings.write`; all four are session-only, no
public capability and no bearer scope, so the guard answers `401 session_invalid` before
`403 forbidden`; a status key never resolves a resource of another user and is no IDOR
key of the public layer), C re-checked for the changed files: both bodies pass through
`ticketStatusCreateRequestSchema` / `ticketStatusUpdateRequestSchema` before anything is
read — the key is bound to `^[A-Z][A-Z0-9_]{0,39}$`, the two names to 1–80 trimmed
characters, the color to a six-digit hex value and the position to 0–999 — the `:key`
path parameter is format-checked again before the delete lookup and otherwise enters
only a drizzle-bound `eq`, the insert, the update, the delete and both usage counters
bind their values through drizzle and their `sql` templates carry column references
only (no request value is interpolated into SQL anywhere), and the key-format CHECK
of migration 0040 is the database backstop of the schema rule, D, E, F, G, H, I and
J untouched (no frontend, no outbound request, no new environment key, no upload, no
dependency, no compose or workflow change), K re-checked for the touched files: no log
line is added, an answer carries the machine key, the two localized names, the color,
the position, the flags, the two timestamps and the number of the tickets that carry
the status — no name of a person, no contact value, no secret — and the new test writes
throwaway users with `example.org` addresses, a mock object number and mock tickets
only. No new finding.

Transition-table pass: 2026-11-15, diff `2b2b7fa..` (WP-M14-38a —
`apps/api/src/db/migrations/0041_ticket_transitions.sql` plus its journal entry,
`apps/api/src/db/schema.ts` and `apps/api/src/db/__tests__/ticketTables.integration.spec.ts`)
— areas A and B re-checked in full (the package adds no route, no capability and no
bearer scope: the route table is unchanged, guards and session handling untouched), C
re-checked for the changed files: the migration is literal SQL only — no request value
enters it — both foreign keys cascade onto the unique `ticket_statuses.key`, the dropped
`tickets_status_check` is the accepted ADR-0025 decision 5 (the rows of `ticket_statuses`
are the status configuration and a ticket keeps its status key as history), the schema
mirror binds every column through drizzle and the updated test asserts the new contract
(an unknown status key is stored, the priority and source CHECKs and the duplicate
`client_uuid` still rejected), D–J untouched (no frontend, no outbound request, no new
environment key, no upload, no dependency, no compose or workflow change), K re-checked
for the touched files: no log line added, no answer changed, the test writes mock object
numbers and the `DONE` machine key only — no name, no contact value, no secret. No new
finding.

Transition-service pass: 2026-11-15, diff `c3afab4..` (WP-M14-38b — the shared
contracts in `packages/shared/src/schemas/ticket.ts`, the new
`apps/api/src/tickets/transition-service.ts` and the new
`apps/api/src/tickets/__tests__/transition-service.integration.spec.ts`) — areas A
and B re-checked in full (the package adds no route, no capability and no bearer
scope: the route table, the guards and the session handling stay the ones of
WP-M14-36 and WP-M14-38a), C re-checked for the changed files: the service runs one
select over `ticket_transitions` bound to the schema columns without any client input,
without a `sql` template and without value interpolation, `resolveTransition` is pure
and compares its arguments in memory only, and the zod contract `ticketTransitionSchema`
binds the row shape — both status keys to the key format of `ticketStatusKeySchema`
(the database backstop is the key-format CHECK of migration `0040`), the event key to
`^[a-z][a-z0-9_]{0,39}$`, `condition` to a nullable record — so no foreign value
reaches a query and no answer exists at all in this layer, D–J untouched (no frontend,
no outbound request, no new environment key, no upload, no dependency, no compose or
workflow change), K re-checked for the touched files: no log line is added and nothing
is answered, the test writes no ticket and carries the machine keys of the seeded
workflow only — no name, no contact value, no secret. No new finding.

Transition-administration pass: 2026-11-15, diff `43cb913..` (WP-M14-39 — `apps/api/src/tickets/transition-service.ts`,
`apps/api/src/tickets/transition-routes.ts`, the registration in `apps/api/src/index.ts` and the new
`apps/api/src/tickets/__tests__/transition-management.integration.spec.ts`) — areas A and B re-checked
in full (the route table gains four rows: `GET /api/v1/admin/transitions` behind the `settings.read`
`requirePermission` preHandler and `POST /api/v1/admin/transitions`, `PATCH` and `DELETE`
`/api/v1/admin/transitions/:id` behind `settings.write`; all four are session-only, no
public capability and no bearer scope, so the guard answers `401 session_invalid` before
`403 forbidden`; the `:id` path parameter is a UUID, not an IDOR key of the public layer and
never resolves a resource of another user), C re-checked for the changed files: the request bodies
of `POST` and `PATCH` pass through the local `transitionCreateRequestSchema` /
`transitionUpdateRequestSchema` before anything is read — both status keys bound to
`ticketStatusKeySchema` (`^[A-Z][A-Z0-9_]{0,39}$`), the event key bound to
`^[a-z][a-z0-9_]{0,39}$`, `condition` to a nullable record — the `:id` path parameter is
format-checked with `z.uuid()` before the select/update/delete and otherwise enters only
a drizzle-bound `eq`, every insert, update, delete, existence probe and duplicate probe
binds its values through drizzle with no `sql` template that interpolates a request value
(the two `sql` uses of the module are column-reference aggregates only), a status key that
names no row of `ticket_statuses` answers `400 invalid_status_key` with the field path
before any write (the FK of migration `0041` is the database backstop) and a duplicate
`(from_status, event_key)` is caught as the SQLSTATE 23505 of the unique index of that
migration → `409 transition_duplicate` with the pair, D, E, F, G, H, I and J untouched (no
frontend, no outbound request, no new environment key, no upload, no dependency, no compose
or workflow change), K re-checked for the touched files: no log line is added, an answer
carries the row identity, the two machine keys, the event key, the stored `condition` record,
the `active` flag and the `updatedAt` timestamp only — no name of a person, no contact value,
no secret — and the new test writes throwaway users with `example.org` addresses, machine
keys and mock UUIDs only. No new finding.

Transition-UI pass: 2026-11-15, diff `587f7ad..` (WP-M14-39b — the new web page
`apps/web/src/admin/transition-page.tsx`, the client route table `apps/web/src/routes/index.tsx`,
the settings menu `apps/web/src/settings/settings-page.tsx`, the de/en `settings.json` and `common.json`
and the page test) — areas A and B re-checked in full (no new API route, no new capability, no
bearer scope: the client route `/admin/transitions` stays behind `RequireSession` inside the `App`
shell, so an unauthenticated visit renders the login form and the server guard of WP-M14-39 stays the
only enforcement point; the route table is unchanged), C re-checked for the touched files: the page
reads the rows through `apiFetch` and sends only the field values the user typed — both status keys
bound to `ticketStatusKeySchema` and the event key to `ticketTransitionEventKeySchema` before the
request is sent — no SQL template, no path join and no upload is touched, D re-checked for the page:
the form renders what the user typed, the confirmation dialog shows the machine keys of the row only
and no secret, token, cookie or account value enters the DOM, the row identity is the `id` of the row
and never resolves a resource of another user, F re-checked: the new locale keys hold machine keys,
static text and the `{{from}}`/`{{event}}`/`{{id}}` interpolations of those machine keys only, K
re-checked: no log line is touched and the page test carries mock machine keys, mock UUIDs and an
`example.com` e-mail only. No new finding.

Ntfy-topic pass: 2026-11-16, diff `4abe93f..` (WP-M14-72 — `apps/api/src/notifications/accounts.ts`,
`apps/api/src/notifications/receivers.ts`, `docker-compose.yml` and the receivers spec plus the
fixture updates in `outbox.unit.spec.ts` and `phase14-exit.integration.spec.ts`) — areas A and B
re-checked in full (no new route, no capability and no bearer scope: the package changes the
stored ntfy topic and the recipient read of the existing outbox path only, the route table and
the guard answers stay the ones of WP-M14-16 and WP-M14-19), C re-checked for the touched files:
`newNtfyTopic()` is `node:crypto` `randomBytes(16)` rendered as hex — a 128-bit value with the
`stoerdesk-` prefix, never derived from a user id; `storeAccount` keeps its drizzle-bound upsert
and only replaces an empty `externalId` in memory before the write, `ntfyRecipients` narrows its
answer to the stored topics (the `stoerdesk-<userId>` fallback removed, no new select, no
interpolation, the event type stays a server-side constant), D, E to H and J untouched (no
frontend, no outbound request change, no new environment key, no upload, no dependency, no CI
change), I re-checked for `docker-compose.yml`: the `backup` service mounts the named volume
`ntfydata` read-only (`:ro`) at `/data/ntfy` and tars it — no host port added, no secret on a
command line and ntfy stores the API token hashed, so the archive carries no plaintext token,
K re-checked for the touched tests: the fixtures carry mock topics (`stoerdesk-stored`,
`shared-topic`), the entropy assertion is a format match only and no log line is touched —
one accepted deviation: the ntfy adapter still logs the topic of a send, and a topic is now the
only access secret of a subscription (the finding and its class are recorded in
`.security/findings.md`, not here).

Ntfy-subscription pass: 2026-11-16, diff `8bab9fd..` (WP-M14-72b —
`apps/api/src/notifications/routes.ts` and `apps/api/src/notifications/__tests__/routes.unit.spec.ts`)
— areas A and B re-checked in full (no new route, no new capability and no bearer
scope: the existing `GET /api/v1/notifications/accounts/ntfy` stays session-guarded
only, the user id is taken from the session and enters the select and the upsert
predicate only as a drizzle-bound `eq`, so the stored topic of another user can
never be read or replaced; the provisioning write is the `storeAccount` of WP-M14-08
with its drizzle-bound upsert over the unique `(user_id, channel)` key), C re-checked
for the touched route: the new select reads only the `externalId` column of
`notificationAccounts` under the session-bound predicate — no request value exists
at all (an empty `GET` carries no body and no parameter), no `sql` template and no
interpolation is added, the provisioned topic is `node:crypto` randomness from
`newNtfyTopic()` and never client-supplied, the stored topic only ever answers
inside the subscription address and the deep link of the owning user, D to J
untouched (no frontend, no outbound request, no new environment key, no upload, no
dependency, no compose or workflow change), K re-checked: no log line is touched,
the new tests carry the mock topic `stoerdesk-stored` and `example.org`-style mock
users only and the entropy assertion is a format match. No new finding.

own-topic-test pass: 2026-11-18, diff `ce79f4a..` (WP-M14-121 — `apps/api/src/notifications/routes.ts`,
`apps/web/src/settings/notifications-page.tsx` and the two touched tests) — areas A
and B re-checked in full (the route table gains `POST
/api/v1/notifications/accounts/ntfy/test`, guarded by the session only — no
permission key, no bearer scope, no public capability, so the guard answers
`401 session_invalid` before anything is read; the user id comes from the session
and enters the select only as a drizzle-bound `eq` pair; the settings page keeps
`RequireSession`), C re-checked for the touched route: the new select reads only
the `externalId` column of `notificationAccounts` under the session-bound
predicate, the request body is never parsed at all — a client-supplied topic can
never enter the send — and the topic reaches the adapter only through the
existing `sendTestMessage` options on the stored topic, D re-checked for the
settings page (the button sends an empty JSON body, the topic of the card never
travels in a request again), K re-checked: no log line touched, the new tests
carry the mock topics `stoerdesk-stored`/`stoerdesk-other` and mock users only.
No new finding.

dead-subscription pass: 2026-11-18, diff `75f36d51..` (WP-M14-130a —
`apps/api/src/notifications/channels/web-push.ts`,
`apps/api/src/notifications/channels/index.ts`,
`apps/api/src/notifications/web-push-subscriptions.ts` and the two touched tests) —
areas A and B re-checked in full (no new route, no new capability and no bearer
scope: the web-push adapter and its closure stay inside the chain of the
outbox), C re-checked for the touched files: the removal of the dead devices
binds the endpoints through the drizzle `inArray` of a column reference — no
request value, no `sql` template and no interpolation enters the delete — and
the endpoints come from the answer of the push service, never from a client,
D–J untouched (no frontend, no new environment key, no upload, no dependency, no
compose or workflow change), K re-checked: no log line is added, the endpoint is
a capability url and stays out of every log line and every error text, the
adapter reports the dead endpoints in the answer of the send and never in a
message, and the new tests carry mock endpoints of the `push.example.org` domain
only. No new finding.

health-warning-row pass: 2026-11-18, diff `29a6436f..` (WP-M14-130b —
`apps/api/src/db/migrations/0049_channel_health_warning.sql`,
`apps/api/src/db/migrations/meta/_journal.json`, `apps/api/src/db/schema.ts` and the
new migration spec) — areas A and B re-checked in full (the diff adds no route,
no capability and no bearer scope), C re-checked for the touched files: the
migration is literal SQL without a request value, the checks of the `outbox`
table name the eight event types and the instance row of the warning, the
Drizzle mirror binds no new value and the new spec writes mock machine keys and
mock UUIDs only, D–J untouched (no frontend, no outbound request, no new
environment key, no upload, no dependency, no compose or workflow change), K
re-checked: no log line is added, the warning row carries no ticket number, no
contact value and no credential — only the event type and the channel. No new
finding.

health-warning-check pass: 2026-11-18, diff `a2eee59..` (WP-M14-130c —
`apps/api/src/notifications/health.ts`, `apps/api/src/notifications/outbox.ts`,
the two server locale files and the new integration spec) — areas A and B
re-checked in full (the diff adds no route, no capability and no bearer scope:
the daily check is a job of the outbox queue), C re-checked for the touched
files: the broken channels come from one aggregate query over the rows of the
outbox with drizzle-bound values, the guard of the warning reads the rows of the
last 24 hours over the same bound parameters, the warning row carries the kind
of the broken channel and its machine code — never a ticket number, never
contact data and never a credential — and the message of the row is the
translated text of the shared server bundle, D–J untouched (no frontend, no new
environment key, no upload, no dependency, no compose or workflow change), K
re-checked: no log line carries anything but the queue name and the number of
the warnings, the warning text carries no emergency number (`PLAN.md` §2) and no
contact value, and the new tests carry mock channel kinds and mock machine
codes only. No new finding.

1. `git ls-files` — the full file list; every area is worked along this list.
2. Area A Authentication: login/logout, cookie & session token handling, token
   entropy + storage, expiry, logout destroy, test/probe routes.
3. Area B Autorisation: route table (below) — Method, Pfad, Guard, note; every
   guarded route needs its `requirePermission`/capability preHandler; public routes
   are only the documented capability routes (IDOR check: objectNo, ticketId,
   photoId, status_token).
4. Area C Input/Injection: zod schemas, LIKE/SQL interpolation (drizzle binds
   values), path/filename construction, data-URL upload, body limits, header
   parsing, no HTML assembly, XSS on user content.
5. Area D Frontend: token storage in the PWA, CSP/HSTS, service worker cache.
6. Area E HTTP-Hardening: helmet, CORS origin list, reverse-proxy headers, TLS.
7. Area F Secrets/Config: `.env` ignored, `.env.example` placeholders, compose
   `:?` required secrets, `.github` no secret echo, dependabot.
8. Area G Files/Uploads: uploads volume, magic-byte validation, path joins.
9. Area H Dependencies: `npm audit` root + `apps/api` + `apps/web` +
   `packages/shared`.
10. Area I Docker/Compose: runtime uid, volumes, proxy headers.
11. Area J CI/CD: workflow env, pinned actions, secret scope.
12. Area K Logging/PII: log calls carry codes, no contact/email/phone params,
   no token in log lines.

Findings format (in `.security/findings.md`): `SEC-nnn` + short title; lines
`Fundstelle` (file:line), `Severity` (hoch|mittel|niedrig), `Status` (open|fixed),
`Attack path`, `Fix`.

Password-reset pass: 2026-11-18, diff `355f600d..048067ab` (WP-M14-148 … WP-M14-148f — the migration `0051`, the session and the guards, the route of the reset, the form of the own password and the panel of the administration) — areas A and B re-checked in full (the route table gains `POST /api/v1/users/:id/password` behind the `user.write` preHandler, no public capability and no bearer scope; the session plugin reads the flag of the one-time password per request, the session guard and the permission guard answer `403 { code: 'password_change_required' }` while the flag is set, and `GET /api/v1/me` and `PATCH /api/v1/users/me` are the only two routes that stay reachable), C re-checked for the changed files (the `:id` path parameter is format-checked by `z.uuid()` before the select, every write binds its values through drizzle, the generated password enters no query and the migration is literal SQL without a request value), D re-checked for the two web modules (the panel shows the plaintext of the one-time password once and copies it into the clipboard by the request of the office — no hash, no token and no cookie enters the DOM), F re-checked (the plaintext is answered once, never stored in a row, never logged and never answered a second time — the write-only rule of ADR-0005 holds for the reset as well), H re-run (`npm audit --omit=dev` reports the same 4 advisories — 1 high in `@fastify/static`, 3 moderate in the transitive `glob`/`minimatch`; no dependency changed in this diff, the finding stays open in `.security/findings.md`) and K re-checked (the log line of the reset carries the code `password_reset` only — no e-mail, no plaintext and no hash; the new tests carry mock e-mails and a mock password only). No new finding.

readiness-technician pass: 2026-11-18, diff `33b42620..` (WP-M14-151 — `packages/shared/src/schemas/oncall.ts`, `apps/api/src/oncall/routes.ts`, `apps/web/src/features/oncall/readiness-calendar.tsx` and their three tests) — areas A and B re-checked in full (the route table is unchanged: no new route, no new capability, no bearer scope; the shift list keeps the `oncall.read` preHandler and the members route its `oncall.read` preHandler; the calendar makes no request of its own any more), C re-checked for the changed files (the shift list reads the distinct `user_id` values of the range through one drizzle-bound `inArray` select of `users`, the values never enter a template, a path or a URL, the contract `oncallShiftSchema` still validates every row), D re-checked for the calendar (it renders the given and the family name of the technician the answer carries, the email only as the fallback of an empty name — the same display rule the pool members already used; without the permission `oncall.read_names` no name enters the DOM) and K re-checked (no log line added, the answer carries the display data of the technician of a shift beside the shift — guarded by `oncall.read` like the pool members route, the gate to the names is in the web app; the new tests carry the mock persons `Max Mustermann`, `Erika Example` and `Otto Outside` with `example.org`/`example.com` emails only). No new finding.

internal-comment pass: 2026-11-18, diff `95c121f1..` (WP-M14-149b —
`packages/shared/src/schemas/ticket.ts`, `apps/api/src/tickets/internal-actions.ts`,
`apps/api/src/tickets/internal.ts` and the integration spec) — areas A and B
re-checked in full (the route table gains `POST
/api/v1/tickets/:ticketNo/comments/internal` behind the `ticket.comment.internal`
preHandler, no public capability and no bearer scope; the session handling is
unchanged — the route reads the user of the session and answers `401
session_invalid` without one, and a colleague without the key answers `403
forbidden`), C re-checked for the changed files (the body passes through the zod
schema of the comment route before anything is written — a uuid as the
idempotency key, the text trimmed and bounded to 2000 characters — the path
parameter is format-checked by `ticketNoSchema` before the select and the insert
of the event binds its values through drizzle, so no request value enters a
template or a path), D re-checked (no file of the web app changed in this diff),
H re-run (`npm audit --omit=dev` reports the same 4 advisories — 1 high in
`@fastify/static` and 3 moderate in the transitive `glob`/`minimatch`; no
dependency changed in this diff and the finding stays open in
`.security/findings.md`) and K re-checked (no log line added, the answer of the
route carries the ticket number, the time of the event and the replay flag only
— no contact value, no IP; the new tests carry mock e-mails and a mock password
only). No new finding.

display-settings pass: 2026-11-18, diff `98cd57c9..` (WP-M14-149d —
`packages/shared/src/schemas/settings.ts`, `apps/api/src/settings/branding.ts`
and the integration spec) — areas A and B re-checked in full (the route table
gains `GET /api/v1/settings/display` behind the `ticket.read` preHandler, no
public capability and no bearer scope; the session handling is unchanged — the
route reads the session and answers `401 session_invalid` without one, and a
colleague without `ticket.read` answers `403 forbidden`), C re-checked for the
changed files (the colour of the row is read through a drizzle-bound select of
the settings key, the body of the update passes through the zod schema before
anything is written — a hex value of the form `#rrggbb` — and the write binds
its values through drizzle, so no request value enters a template or a path),
D re-checked (no file of the web app changed in this diff), H re-run (`npm audit
--omit=dev` reports the same 4 advisories — 1 high in `@fastify/static` and 3
moderate in the transitive `glob`/`minimatch`; no dependency changed in this diff
and the finding stays open in `.security/findings.md`) and K re-checked (no log
line added, the answer carries the colour only — no contact value, no IP; the
new tests carry mock e-mails only). No new finding.

internal-comment-colour pass: 2026-11-18, diff `05ce0f13..` (WP-M14-149e —
the page of the Darstellung, the two locale files and the page test) — areas A
and B re-checked in full (no new API route, no new capability and no bearer
scope: the page reads the colour through the route of WP-M14-149d and writes it
through the existing route of the branding), C re-checked for the changed files
(the colour is checked in the browser before it leaves — a hex value of the form
`#rrggbb` — and the page never assembles a path, a URL or SQL from it), D
re-checked (the page renders the colour as the background of a swatch; no token,
secret or cookie enters the DOM and the PWA stores nothing new) and K re-checked
(no log line added, the test carries mock values only). No new finding.

internal-comment-offline pass: 2026-11-18, diff `3104a1a8..` (WP-M14-149f —
`apps/web/src/lib/outbox.ts`, `apps/web/src/features/tickets/use-internal-actions.ts`,
`apps/web/src/lib/sw-routes.ts` and the two tests) — areas A and B re-checked in
full (no new API route, no new capability and no bearer scope: the queue posts
to the route of WP-M14-149b, which exists), C re-checked for the changed files
(the queue writes the note as a row of the kind `internal_comment` into
IndexedDB — the text of the field of the browser, never a value of a request —
and no value enters a template, a path or a URL), D re-checked (the predicate of
the write matches the route of the internal comment
`<api-base>/v1/tickets/<no>/comments/internal` and the public comment route stays
outside; the invalidation drops the cached copy of the written ticket and
touches no other cache) and K re-checked (no log line added, the tests carry
mock values only). No new finding.

internal-comment-view pass: 2026-11-18, diff `e35d0db8..` (WP-M14-149g —
`apps/web/src/features/tickets/ticket-detail-page.tsx`, the two locale files and
the page test) — areas A and B re-checked in full (no new API route, no new
capability and no bearer scope: the view writes through the route of WP-M14-149b
and reads the colour through the route of WP-M14-149d), C re-checked for the
changed files (the text of the note travels in the body of the request and is
rendered as text by React — never assembled as HTML; the colour of the instance
is used as the background of the field and of the entry, never in a path or a
URL), D re-checked (the checkbox of the internal comment appears only with the
key `ticket.comment.internal` — the hiding is cosmetic, the guard of the route
stays the only enforcement point; the note of the colleagues is rendered as
text and no token, secret or cookie enters the DOM) and K re-checked (no log
line added, the test carries mock values only). No new finding.

escalation-way pass: 2026-11-19, diff `8264b46d..653f3471` (WP-M17-00 … WP-M17-03 —
the spec of `specs/07-escalation.md` §7.5 and `specs/10-notifications.md` §11.4,
ADR-0037, the resolver `apps/api/src/notifications/receivers.ts`, the dispatcher
`apps/api/src/escalation/actions.ts`, the distribution
`apps/api/src/escalation/distribution.ts`, the escalation editor
`apps/web/src/admin/escalation-action-editor.tsx`, the own page
`apps/web/src/settings/notifications-page.tsx` and the locale files) — areas A and
B re-checked in full (no new API route, no new capability and no bearer scope: the
package changes the routing of an internal service, the route table of the
installation is unchanged), C re-checked for the changed files (the resolver reads
`notification_preferences` and `notification_accounts` through drizzle with bound
values — `eq` and `inArray` over column references, no interpolation and no client
input at all: the user ids come from the rows of the installation, the target of
the action and the shifts of the pool), D re-checked (the changed web modules
render the new texts as text by React and change labels only — no route, no sink
for foreign input), H re-run (`npm audit --omit=dev` reports the same 4 advisories
in `@fastify/static` and its transitive `glob`/`minimatch` — SEC-022 stays open, no
dependency changed in this diff) and K re-checked (no log line added; the topic of
a recipient travels in the row of the outbox as before, the tests carry mock
topics and `example.invalid` addresses only). No new finding.
## Route table (checked structure — B)

Complete at the repeat pass: 91 routes, 78 guarded by `requirePermission`, 2 by
`requireUser`, 1 test-only probe, 11 public. The password-reset pass adds one route
(`POST /api/v1/users/:id/password`, `user.write`). The internal-comment pass
adds one route (`POST /api/v1/tickets/:ticketNo/comments/internal`,
`ticket.comment.internal`). The display-settings pass adds one route (`GET
/api/v1/settings/display`, `ticket.read`). The public-tile pass adds one route
(`GET /api/v1/public/map-tiles/:capability/:z/:x/:y.png`, public — the HMAC
capability of the ticket, WP-M71-05b).

| Method | Pfad | Guard / Capability |
| --- | --- | --- |
| POST | /api/v1/auth/login | public (rate limit by IP) |
| POST | /api/v1/auth/logout | session cookie destroy |
| GET | /api/v1/me | requireUser |
| PATCH | /api/v1/users/me | requireUser |
| GET/POST/PATCH | /api/v1/users[/:id] | user.read / user.write |
| POST | /api/v1/users/:id/password | user.write (the one-time password of the administration, WP-M14-148d) |
| GET/POST/PATCH/DELETE | /api/v1/roles[/:key] | role.read / role.write |
| GET/POST/PATCH/DELETE | /api/v1/groups[/:id] | user.read / user.write |
| GET/PUT | /api/v1/settings/branding | settings.read / settings.write |
| GET | /api/v1/settings/title-switch | ticket.create |
| GET/PUT | /api/v1/settings/deadlines | settings.read / settings.write |
| GET/PUT | /api/v1/settings/oncall | settings.read / settings.write |
| GET/POST/PATCH/DELETE | /api/v1/text-templates[/:id] | settings.read / settings.write |
| GET/POST/PATCH/DELETE | /api/v1/admin/statuses[/:key] | settings.read / settings.write (apps/api/src/tickets/status-routes.ts) |
| GET/POST/PATCH/DELETE | /api/v1/admin/transitions[/:id] | settings.read / settings.write (apps/api/src/tickets/transition-routes.ts) |
| GET | /api/v1/public/text-templates | public catalog (active only) |
| GET/POST/PATCH/DELETE | /api/v1/objects[/:objectNo] | object.read / object.write / object.delete |
| POST | /api/v1/objects/import and /api/v1/objects/import/preview | object.import (objects/import-routes.ts:42) |
| POST | /api/v1/objects/:objectNo/regenerate-qr | object.regenerate_qr (objects/qr.ts:164) |
| GET | /api/v1/public/qr/:token | public QR resolve |
| GET/POST/PATCH/DELETE | /api/v1/oncall/pools[/:id] | oncall.read / oncall.admin |
| GET | /api/v1/oncall/pools/:id/members | oncall.read |
| GET/POST/PATCH/DELETE | /api/v1/oncall/shifts[/:id] | oncall.read / oncall.plan / oncall.admin |
| GET | /api/v1/oncall/shifts/:id/history | oncall.read |
| POST | /api/v1/oncall/shifts/generate | oncall.plan |
| POST | /api/v1/oncall/shifts/:id/{confirm,decline} | oncall.confirm (+ service-level owner/admin check) |
| POST | /api/v1/oncall/shifts/:id/swap | oncall.swap (+ service: must own the shift) |
| GET | /api/v1/oncall/swaps | oncall.admin |
| POST | /api/v1/oncall/swaps/:id/{accept,approve,reject,cancel} | oncall.swap / oncall.admin (service-level pool-member and self checks) |
| GET | /api/v1/oncall/warnings | oncall.read |
| GET | /api/v1/oncall/ical-url | oncall.read |
| GET | /api/v1/oncall/ical/:token.ics | public (HMAC capability) |
| GET/POST/PATCH/DELETE | /api/v1/admin/bma-sync/* | object.read / object.import / object.write |
| GET/POST | /api/v1/admin/update/* | system.update |
| POST | /api/v1/tickets | ticket.create |
| GET | /api/v1/tickets | ticket.read (list) |
| GET | /api/v1/tickets/:ticketNo | ticket.read (detail) |
| POST | /api/v1/tickets/:ticketNo/comments | ticket.comment |
| POST | /api/v1/tickets/:ticketNo/comments/internal | ticket.comment.internal (the internal comment, WP-M14-149b) |
| GET | /api/v1/settings/display | ticket.read (the colour of the internal comment, WP-M14-149d) |
| GET | /api/v1/tickets/:ticketNo/photos/:photoId | ticket.read |
| DELETE | /api/v1/tickets/:ticketNo | ticket.delete |
| GET/POST | /api/v1/privacy/tickets/:ticketNo/{export,erase} | user.write (apps/api/src/privacy/routes.ts) |
| POST | /api/v1/tickets/:ticketNo/pause\|resume | ticket.review |
| POST | /api/v1/tickets/:ticketNo/{review,work-order,assign,offer,claim,accept,decline,acknowledge,close,reopen,cancel,uncancel} | workflow routes, ticket.* per route |
| POST | /api/v1/public/tickets | public report (IP+QR-token throttle) |
| GET/POST | /api/v1/public/tickets[/open\|:ticketNo/comments] | public duplicate hint (QR-token capability) |
| GET | /api/v1/public/tickets/:token/status | public status (status_token capability) |
| GET | /api/v1/public/map-tiles/:capability/:z/:x/:y.png | public map tile (HMAC capability of the ticket, only the tiles around the visible position — WP-M71-05b) |
| POST | /api/v1/public/altcha/challenge | public altcha (verification runs inline in the report handler) |
| GET | /api/v1/_test/require-permission/:keys | test-only (NODE_ENV=test, index.ts:148) |
| GET | /api/v1/notifications/status | notification.read (notifications/routes.ts) |
| GET | /api/v1/health | public health |

IDOR keys checked: `objectNo` (DB-bound), `ticketId`/`ticketNo` (DB-bound),
`photoId` (randomUUID), `statusToken`/`qrToken` (capability, 256-bit random),
`capability` of the public tile route (HMAC over the ticket and the deadline of
the visibility, WP-M71-05b — a wrong capability and a ticket without a visible
position answer the same).

shift-history pass: 2026-11-19, diff `80e329c7..3c15238d` (WP-M14-154a and
WP-M14-154b — `packages/shared/src/schemas/oncall.ts`, `apps/api/src/oncall/events.ts`,
`apps/api/src/oncall/routes.ts`, `apps/web/src/features/oncall/shift-detail-dialog.tsx`,
`apps/web/src/features/oncall/readiness-calendar.tsx`,
`apps/web/src/features/oncall/my-shifts-page.tsx`, the two locale files and the three
tests) — areas A and B re-checked in full (the route table gains `GET
/api/v1/oncall/shifts/:id/history` behind the `oncall.read` preHandler, no public
capability and no bearer scope; the session handling is unchanged — the route reads
the session and answers `401 session_invalid` without one, and a colleague without
`oncall.read` answers `403 forbidden`; the create and the generate route take the
actor of the event from the session instead of a request field, so no colleague can
attribute a shift to another user), C re-checked for the changed files (the `:id`
path parameter is format-checked by `z.uuid()` before the select, the events are read
through drizzle-bound `eq`/`inArray` selects and every value of the event payload
stays bound — no request value enters a template, a path or a URL; the response
contract validates every row), D re-checked for the dialog (it renders the given and
the family name of the people the answer carries, the e-mail only as the fallback of
an empty name; without the permission `oncall.read_names` no name enters the DOM),
H re-run (`npm audit --omit=dev` reports the same 4 advisories — 1 high in
`@fastify/static` and 3 moderate in the transitive `glob`/`minimatch`; no dependency
changed in this diff and the finding stays open in `.security/findings.md`) and K
re-checked (no log line added, the answer carries the type, the time, the acting and
the referenced person, the state transition and the decline reason — the decline
reason is the text of the colleague, no contact value and no IP; the new tests carry
the mock persons `Max Mustermann`, `Erika Example` and `Otto Outside` with
`example.org`/`example.com` e-mails only). No new finding.

web-push pass: 2026-11-19, diff `cab8b9a7..24c42f1e` (WP-M14-170 … WP-M14-173 —
`apps/api/src/notifications/config.ts`, `apps/api/src/notifications/channels/index.ts`,
`apps/api/src/notifications/channels/web-push.ts`,
`apps/api/src/notifications/web-push-subscriptions.ts`, `apps/web/src/lib/web-push.ts`,
`apps/web/src/features/settings/WebPushSubscription.tsx`, the four locale files, the
tests and `docs/VAPID-SETUP.md`) — areas A and B re-checked in full (the route table is
unchanged: no new route, no new capability, no bearer scope; the session handling is
unchanged — the card of the settings page uses the existing session-guarded routes of
WP-M14-124 and the device of the user comes from the session), C re-checked for the
changed files (the row of the channel is read through the drizzle-bound
`eq(notificationChannels.kind, 'webpush')`, the devices are read through a drizzle
select without a request value, and the endpoint of the device that the card removes
travels through the existing schema `webPushUnsubscribeRequestSchema`
(`z.url().max(2000)`) — no value enters a template, a path or a URL), D re-checked for
the two web modules (the card renders the texts of the interface only — the public key
of the server and the key of the browser never enter the DOM, and the private key
never reaches the browser), F re-checked (the private VAPID key stays write-only: the
new `readWebPushConfiguration` hands the trio to the channel of the server and never to
an answer — the API answers the public key and `secretSet` as before, the key is never
logged and never enters the repository), H re-run (`npm audit --omit=dev` reports the
same 4 advisories — 1 high in `@fastify/static` and 3 moderate in the transitive
`glob`/`minimatch`; no dependency changed in this diff and the finding stays open in
`.security/findings.md`) and K re-checked (the log line of a failed send carries the
machine code of the cause, the status number of the push service or the errno of the
transport — never the endpoint of a device, never a key, no contact value and no IP;
the new tests carry mock endpoints and mock keys only). No new finding.

web-push-transport pass: 2026-11-23, diff `2e631b2f..` (WP-M14-176 —
`apps/api/src/notifications/channels/web-push.ts`,
`apps/api/src/notifications/channels/__tests__/web-push.test.ts`,
`apps/api/src/notifications/channels/__tests__/web-push-esm.spec.ts`, the two locale
files and `docs/VAPID-SETUP.md`) — areas A and B re-checked in full (the route table is
unchanged: no new route, no new capability, no bearer scope; the session handling is
unchanged), C re-checked for the changed file (the endpoint of a device is read from
`push_subscriptions` and reaches the library unchanged — it travels through no
template, no path and no URL of our own; the name of a transport failure now passes
a filter of up to 64 characters in `^[A-Z][A-Z0-9_]{2,63}$`, so it still accepts only a
machine name — a capability url carries lower-case letters and `/`, `:` and `-` and can
never match it), D re-checked for the two locale files (only interface texts, no value
of a device enters the DOM), E re-checked (the outbound request now carries a socket
timeout of ten seconds — the connection to the push service cannot hang forever), F
re-checked (the private VAPID key stays write-only: it is handed to the library and
never to an answer, a log line or the repository), H re-run (`npm audit --omit=dev`
reports the same 4 advisories — 1 high in `@fastify/static` and 3 moderate in the
transitive `glob`/`minimatch`; no dependency changed in this diff and the finding stays
open in `.security/findings.md`) and K re-checked (the log line of a failed send still
carries the machine code of the cause, the status number of the push service or the
errno of the transport — never the endpoint of a device, never a key, no contact value
and no IP; the new test runs the adapter in a child process and carries a loopback
address and mock keys only). No new finding.

the order of the list and the direction of the history pass: 2026-11-23, diff
`2e631b2f..c7bcf15b` (WP-M16-10b … WP-M16-24d — the accent sweep of the
administration, the localisation, the shared row menu, the order of the staff list
and the renamed direction of the history; the API files of the diff are
`apps/api/src/tickets/list.ts`, `apps/api/src/settings/branding.ts`,
`apps/api/src/notifications/routes.ts`, `apps/api/src/notifications/verification.ts`,
`apps/api/src/stats/routes.ts` and the two shared contracts
`packages/shared/src/schemas/ticket.ts` and
`packages/shared/src/schemas/settings.ts`) — areas A and B re-checked in full (the
route table is unchanged: no new route, no new capability, no bearer scope and no
public route; the session handling is unchanged, the list route keeps its
`requireScopeOrPermission` preHandler (`tickets:read` or the scope `ticket.read`),
the branding routes keep `settings.read`, `settings.write`, `ticket.read` and
`ticket.create`, the notification routes keep `notification.write`; the locale of
the sender in the test message and in the verification code comes from the session
row, never from the request body), C re-checked for the changed files (the order of
the list is a SQL fragment over column references only — `${tickets.priority}` and
`${tickets.status}` — and the `order` and `direction` values are the enum members
of `ticketListQuerySchema`, so no request value is interpolated into a query and the
search pattern stays escaped as after SEC-003; the direction of the history is read
out of the jsonb row and checked against `'asc'`/`'desc'` before it answers, the
write binds the whole row through the drizzle-bound upsert and the key of a row of
an older version is read as a fallback; the attachment name of the CSV export of the
statistics carries the resolved range — `from` and `to` pass the `isCalendarDate`
check, so the header value is a `YYYY-MM-DD` date only; the locale of the sender is
mapped to `'de'` or `'en'` before it reaches the shared `t()`), D re-checked for the
changed web modules (the pages render interface texts and the values of the
branding; the shared row menu renders the actions of a row — no token, no secret, no
cookie and no contact value enters the DOM; the list page reads no longer
`GET /api/v1/settings/display` and sends the order of the office instead of the
direction), E, F, G, I and J unchanged in this diff (no outbound request, no
secret, no upload, no compose file, no workflow and no dependency change — the rows
keep the SHA of their last pass), H re-run (`npm audit --omit=dev` reports the same
4 advisories — 1 high in `@fastify/static` and 3 moderate in the transitive
`glob`/`minimatch`; no dependency changed in this diff and the finding stays open in
`.security/findings.md`) and K re-checked (no log line added; the answers carry
machine keys, colours and directions only — no contact value and no IP; the new
tests carry mock company names, mock dates and the machine key
`ticketSortDirection` only). No new finding.

the assignment of the office pass: 2026-11-23, diff `c7bcf15b..e60563ee`
(WP-M19-02 … WP-M19-08 — the state of an assignment on the ticket, the pool of
the office, the service of the assignment with its refusal chain, the routes of
the assignment, the picker of the ticket view, the notices of the assignment
and the retirement of the multi-technician table; the API files of the diff are
`apps/api/src/tickets/assignment.ts`, `apps/api/src/tickets/workflow-routes.ts`,
`apps/api/src/tickets/workflow.ts`, `apps/api/src/tickets/detail.ts`,
`apps/api/src/escalation/assignee-pool.ts`, `apps/api/src/escalation/config.ts`,
`apps/api/src/escalation/actions.ts`, `apps/api/src/escalation/distribution.ts`,
`apps/api/src/notifications/assignment.ts`, `apps/api/src/db/schema.ts`, the
four migrations `0055` … `0058` and the three shared contracts) — areas A and
B re-checked in full (the route table gains `POST /api/v1/tickets/:ticketNo/assign`
behind the `ticket.assign` preHandler and `POST
/api/v1/tickets/:ticketNo/assignment-answer` behind the `ticket.read` preHandler
plus the assignee check of the service; no public capability, no bearer scope and
no public route; the session handling is unchanged — both routes read the user of
the session and answer `401 session_invalid` without one; `GET
/api/v1/ticket-assign-targets` keeps its `ticket.assign` preHandler), C
re-checked for the changed files (the body of the assignment passes through the
zod schema `assignBodySchema` — a uuid and a boolean — and the body of the
answer through `answerAssignmentBodySchema` — the enum `accepted` or
`declined` — before anything is read; the technician is looked up through a
drizzle-bound `eq` over `users.id` and an unknown or deactivated account is
refused with `400 invalid_request`; the pool of the office is a jsonb setting
whose ids are checked against `users` before they are written — an unknown, a
deactivated or a duplicated id is refused with `400 invalid_assignee`; every
select, insert and update binds its values through drizzle, no request value
enters a query and no SQL is interpolated; the four migrations are literal SQL
without a request value), D re-checked for the changed web modules (the picker
of the assignment renders the names of the technicians and the state of the
assignment — no token, no secret, no cookie and no contact value enters the
DOM; the pool editor of the administration renders the names of the technicians
only), E, F, G, I and J unchanged in this diff (no outbound request, no secret,
no upload, no compose file, no workflow and no dependency change — the rows keep
the SHA of their last pass), H re-run (`npm audit --omit=dev` reports the same
4 advisories — 1 high in `@fastify/static` and 3 moderate in the transitive
`glob`/`minimatch`; no dependency changed in this diff and the finding stays
open in `.security/findings.md`) and K re-checked (no log line added; the
answers carry the ticket number, the names of the technicians and machine keys
only — no contact value and no IP; the new tests carry mock names and
`example.invalid` addresses only; the acceptance test of the offline workflow names the technician of
the assignment over the new route and carries a mock ticket number only). No
new finding.

duty-blocks pass: 2026-11-23, diff `be1b38d4..6f2d3b3b` (WP-M20-02 … WP-M20-08 — the shared duty blocks, the migration `0059`, the generation of the blocks, the route of the pool, the administration, the coupling and the iCal feed) — areas A and B re-checked in full (the route table is unchanged: no new route, no public capability and no bearer scope — `PATCH /api/v1/oncall/pools/:id` keeps its `oncall.admin` preHandler, the plan of a pool is validated before anything is written and a block whose last weekday lies before its first weekday is refused with `400 invalid_request`; the session handling is unchanged), C re-checked for the changed files (the plan of a pool passes through the zod schema of the block — the weekdays `0`–`6`, `from` ≤ `to`, `HH:MM` and `24:00` as the end of the day — before it is written; the stored plan is a jsonb column whose value drizzle binds; the pattern of a shift is read from the columns of the row and never from a request; no request value enters a template, a path or a URL, and the migration `0059` is literal DDL without a request value), D re-checked (the administration renders the weekdays and the times of the blocks — no token, no secret, no cookie and no contact value enters the DOM, and the PWA stores nothing new), E, F, G, I and J unchanged in this diff (no outbound request, no secret, no upload, no compose file, no workflow and no dependency change — the rows keep the SHA of their last pass), H re-run (`npm audit --omit=dev` reports the same 4 advisories — 1 high in `@fastify/static` and 3 moderate in the transitive `glob`/`minimatch`; no dependency changed in this diff and the finding stays open in `.security/findings.md`) and K re-checked (no log line added; the answers carry the blocks of the plan, the ids of the shifts and the machine keys only — no contact value and no IP; the new tests carry mock pool names, mock weekdays and mock times only). No new finding.

normalisation pass: 2026-11-23, diff `6f2d3b3b..ee6eb154` (WP-M21-01 … WP-M21-04 — the ADR-0044, the shared normalisation of the duty blocks, the plan of the pool in the answer and in the write, the plan of the generator, the hint of the administration) — areas A and B re-checked in full (the route table is unchanged: no new route, no public capability and no bearer scope — `GET /api/v1/oncall/pools` and `PATCH /api/v1/oncall/pools/:id` keep their `oncall.read` and `oncall.admin` preHandlers, the plan of a pool passes through the zod schema of the block before it is normalised and before it is written, and the session handling is unchanged), C re-checked for the changed files (the normalisation is a pure function over the blocks that the resolver already validated — the weekdays `0`–`6`, `from` ≤ `to`, `HH:MM` and `24:00` as the end of the day — and it reads no request value; the stored plan is a jsonb column whose value drizzle binds; no request value enters a template, a path or a URL and no migration was added), D re-checked (the plan form of the pool renders the weekdays and the times of the blocks and the hint of the normalisation — no token, no secret, no cookie and no contact value enters the DOM, and the PWA stores nothing new), E, F, G, I and J unchanged in this diff (no outbound request, no secret, no upload, no compose file, no workflow and no dependency change — the rows keep the SHA of their last pass), H re-run (`npm audit --omit=dev` reports the same 4 advisories — 1 high in `@fastify/static` and 3 moderate in the transitive `glob`/`minimatch`; no dependency changed in this diff and the finding stays open in `.security/findings.md`) and K re-checked (no log line added; the answers carry the blocks of the plan, the ids of the shifts and the machine keys only — no contact value and no IP; the new tests carry mock pool names, mock weekdays and mock times only). No new finding.

readiness-view pass: 2026-11-24, diff `ee6eb154..b8b6ad64` (WP-M22-01 — the service worker takes over at once; WP-M23-01 — the readiness view plans the shifts; WP-M14-177 — the record of the inbox as an alarm; WP-M14-178 — the test of the alarm tone) — areas A and B re-checked in full (the route table of the API is unchanged: the diff touches no file of `apps/api`, so no new route, no public capability and no bearer scope came in and the session handling is unchanged; the client route table is unchanged as well — the weekly plan moved from `/admin/oncall` into the existing `/oncall` route, and both stay behind the existing `RequireSession`), C re-checked for the changed files (no file of the API changed in this diff, so no request value reaches a query; the diff adds no migration and no route), D re-checked (the inbox, the bell, the readiness calendar and the weekly plan render interface texts, the ticket number of a ticket message, the names of the technicians of the readiness and the shift data of the own session — no token, no secret, no cookie and no contact value of another user enters the DOM; the share button of the calendar copies the iCal URL of the **own** user into the clipboard of the own browser and the URL never reaches another user; the alarm tone of WP-M14-178 is a choice of this browser in `localStorage` — no token, no credential and no account value is stored, and the tests carry mock values only), E, F, G, I and J unchanged in this diff (no outbound request, no secret, no upload, no compose file and no workflow change — the rows keep the SHA of their last pass; the nginx template of the web image gained only the `Cache-Control: no-cache` of the shell, no port, no mount and no secret), H re-run (`npm audit --omit=dev` reports the same 4 advisories — 1 high in `@fastify/static` and 3 moderate in the transitive `glob`/`minimatch`; no dependency changed in this diff and the finding stays open in `.security/findings.md`) and K re-checked (no log line added; the answers carry the shift data, the ticket number and the names of the own session only — no contact value of another user and no IP; the new tests carry mock names, mock ticket numbers and mock weekdays only). No new finding.

assignment-target pass: 2026-11-25, diff `b8b6ad64..` (WP-M32-01 … WP-M32-05 — the ADR-0057, the contract of the target, the columns of the assignment, the service of the assignment with its refusal chain over the target, the routes of the assignment, the action `assign` of the escalation, the administration of the escalation without the pool of the office, the picker of the ticket view and the migration `0066`) — areas A and B re-checked in full (the route table of the API is unchanged in its guards: `POST /api/v1/tickets/:ticketNo/assign` keeps its `ticket.assign` preHandler and `GET /api/v1/ticket-assign-targets` keeps its `ticket.assign` preHandler — no new route, no public capability, no bearer scope and no public route came in; the session handling is unchanged — both routes read the user of the session and answer `401 session_invalid` without one; the client route table is unchanged as well), C re-checked for the changed files (the body of the assignment passes through the zod schema `assignBodySchema` — the target with its enum `pool`/`group`/`user` and a uuid, the flag `acceptance` — before anything is read; the id of the target is checked against the rows of `oncall_pools`, `groups` and `users` through drizzle-bound `eq` selects and an unknown target is refused with `400 invalid_target`; the members of the target are read through the bound selects of the readiness service; the target of the action `assign` of the escalation is checked against the same rows before it is written; every select, insert and update binds its values through drizzle, no request value enters a query and no SQL is interpolated; the migrations `0065` and `0066` are literal SQL without a request value — the jsonb of the stored actions is rewritten with `jsonb_build_object` over the rows of the table, never over a request value), D re-checked for the changed web modules (the administration and the picker of the ticket view render the names of the pools, the groups and the technicians and the texts of the interface — no token, no secret, no cookie and no contact value enters the DOM; the removed tab of the pool of the office held no other value; the picker sends the id of the target, nothing else), E, F, G, I and J unchanged in this diff (no outbound request, no secret, no upload, no compose file and no workflow change — the rows keep the SHA of their last pass), H re-run (`npm audit --omit=dev` reports the same 4 advisories — 1 high in `@fastify/static` and 3 moderate in the transitive `glob`/`minimatch`; no dependency changed in this diff and the finding stays open in `.security/findings.md`) and K re-checked (no log line added; the answers carry the ids and the display names of the targets and the machine keys only — no contact value and no IP; the new tests carry mock names, mock group names and `example.invalid` addresses only). No new finding.
channels-and-help pass: 2026-11-25, diff `06354714..d2423dbf` (WP-M33-01 — the standard texts of the e-mail; WP-M34-02a — the event `oncall.released`, the migration `0068` and the release of a shift; WP-M34-02b — the inbox names the release; WP-M35-03 — the ticket overview opens open (ADR-0059); WP-M37-01 … WP-M37-03 — the overview of the own channels with the rule of the administration; WP-M36-02 … WP-M36-04 — the help popover, the entry of the settings menu and the page-level ⓘ) — areas A and B re-checked in full (the route table of the API gains no new route, no public capability and no bearer scope: `GET /api/v1/notifications/compliance` keeps the session guard it had and answers the rule of the administration beside the compliance of the user; `DELETE /api/v1/oncall/shifts/:id` and `PATCH /api/v1/oncall/shifts/:id` keep their `oncall.admin` preHandler and their guards; the session handling is unchanged — every route reads the user of the session and answers `401 session_invalid` without one; the client route table gains no new route either — the page-level ⓘ explains the route the page already shows), C re-checked for the changed files (the migration `0068` is literal DDL without a request value — it widens the check of the event type and the check of the row that points at a ticket or a shift, and the row of a released shift belongs to no shift; every insert of the outbox binds its values through drizzle, and the params of the row are built from the row of the shift and never from a request value; the compliance of the user and the rule of the administration are read through drizzle-bound selects, and the answer of the route passes through the zod schema `notificationUserComplianceSchema` before it leaves the server; no request value enters a query, a template, a path or a URL), D re-checked for the changed web modules (the overview of the channels, the inbox, the ticket list, the mailbox and the settings menu render interface texts, the pool name, the period of a shift, the state of a channel and the machine keys only — no token, no secret, no cookie and no contact value enters the DOM; the help popover renders the explanation of the place out of the namespace `help` and reads no value of the session; the panel hangs in the body of the document and carries the text of the place only), E, F, G, I and J unchanged in this diff (no outbound request, no secret, no upload, no compose file and no workflow change — the rows keep the SHA of their last pass), H re-run (`npm audit --omit=dev` reports the same 4 advisories — 1 high in `@fastify/static` and 3 moderate in the transitive `glob`/`minimatch`; no dependency changed in this diff and the finding stays open in `.security/findings.md`) and K re-checked (no log line added; the answers carry the pool name, the period of the shift, the state of a channel, the number of the channels and the machine keys only — no contact value and no IP; the new tests carry mock pool names, mock ticket numbers and machine keys only). No new finding.
readiness-cooperation pass: 2026-12-02, diff `9aa8b88..` (WP-M53-01 … WP-M53-07 — the ADR-0078, migrations `0076` … `0079`, the offer to the pool, the mobile number, the contacts of a shift, the shift comments with mentions, the personal reminder and the year report) — areas A and B re-checked in full (new routes and their guards: `POST /api/v1/oncall/shifts/:id/offer` and `GET /api/v1/oncall/report/:year.pdf` `oncall.admin`; `POST /api/v1/oncall/shifts/:id/claim` `oncall.confirm` plus the membership of the pool in the service; `GET /api/v1/oncall/offers`, `GET/POST /api/v1/oncall/shifts/:id/comments` and `GET/PUT /api/v1/oncall/reminder` `oncall.read` — a write of a comment and of a reminder needs a signed-in user, an API key is refused; `GET /api/v1/oncall/shifts/:id/contacts` `oncall.read` **and** `oncall.read_names` checked by the server, because it answers mobile numbers; `GET /api/v1/oncall/mentionable` `oncall.read_names`; `PATCH /api/v1/users/me` keeps its session guard and writes only the own `mobile_phone`; no public route and no bearer scope came in), C re-checked for the changed files (every body passes a zod schema before anything is read — the comment text 1–2000 characters, at most 20 mention ids, the reminder lead 1–99 and its enums, the mobile number `^[0-9+()/ -]{3,32}$` also as a database check, the year `\d{4}` within 2000–2100; every select, insert and update binds its values through drizzle; the lead interval of the reminder scan is computed from the stored columns, never from a request; the mention ids are kept only for active readers of the readiness; the claim is one conditional update; the migrations are literal DDL), D re-checked (the dialog of a shift renders the mobile numbers only to a role with `oncall.read_names` and as `tel:` links; comments render as text, never as HTML; the PDF is rendered by the server from the rows of the database), E, F, G, I and J unchanged (no outbound request, no secret, no upload, no compose file and no workflow change), H re-run (`npm audit --omit=dev` reports 5 advisories before and after the diff — the new dependency `pdfkit` adds none; the findings stay open in `.security/findings.md`) and K re-checked (no log line added; a mention carries the display name of the author and an excerpt of 140 characters, a reminder the pool and the period — no mobile number enters a notification or a log; the comments table is append-only; the tests carry numbers of the reserved range `+49 30 23125 0xx` and `example.org` addresses only). No new finding.

frame-colour pass: 2026-12-03, diff `430b141f..` (WP-M55-01 — the field `panelColor` of the branding row, validated as hex or empty like the other colours, stored and answered by `/api/v1/settings/branding`) — areas A and B re-checked (the route table is unchanged; the write stays behind `settings.write`), C re-checked for the changed files (zod schema, bound values only), K re-checked (a colour value, no contact data). No new finding.

audit-log pass: 2026-12-01, diff `642dba2..` (WP-M50-01 — the table `app_logs`, the recorder hook, `/api/v1/admin/logs`) — areas A and B re-checked in full (the route table gains four routes under `/api/v1/admin/logs` behind `log.read` and `log.write`, held by the `admin` role only, no public capability and no bearer scope), C re-checked for the changed files (the filters pass through the zod query schema, `q` is LIKE-escaped, every value is bound by drizzle), D re-checked (the page renders the entries as text, the copy button writes the entry JSON of the viewer into the own clipboard), K re-checked (an entry carries the route pattern, UUID path parameters, the status and the machine code — no body, no header, no query string, no IP and no e-mail; the name of the actor is resolved on read). No new finding.

audit-log-everything pass: 2026-12-01, diff `1598606..` (WP-M50-02 — the capture stream, the `auth` events, migration `0073`) — areas A and B re-checked (new route `GET /api/v1/admin/logs/sources` behind `log.read`; the login writes `auth.login_failed` with the reason code and the account id, never the e-mail), C re-checked (the migration is literal DDL; the triggers write the table, the operation and the row id only), K re-checked (Pino lines reach the table as they are logged — the lines carry codes and ids, no body and no contact value; an error stack is cut to 1500 characters, details above 4000 characters are replaced by a marker). No new finding.

log-every-table pass: 2026-12-01, diff `8947392c..` (WP-M50-03 — migration `0074`, `POST /api/v1/client-logs`, the client reporter) — areas A and B re-checked (the new route sits behind the session guard, writes only for the user of the session and is rate limited to 120 per minute; no bearer scope), C re-checked (the body passes a zod schema with a code pattern and length caps, every value is bound by drizzle; the migration is literal DDL), D re-checked (the reporter sends a code, a message cut to 500 characters and the path — no body, no token), K re-checked (the triggers write table, operation, row id and column names, never a value). No new finding.
Stage-entry pass: 2026-12-01, diff `4f6fbd1..` (ADR-0073 — the press of a stage button runs the actions of its stage, the display condition) — areas A and B re-checked in full (no route added or removed; the workflow, assign and offer routes keep their `requirePermission` preHandler and the session guard, the stage check runs inside the handler after both and only narrows what a press may do — it answers `409 stage_not_available`, never more access; the ticket detail answers fewer stage buttons, never another ticket's data), C re-checked for the changed files (`escalation/stage-entry.ts` reads and writes through drizzle with bound values only — `eq`/`inArray` over the ticket id from the resolved row and the stage keys of the chain; no request value enters a query), D re-checked (the web change renames a heading and help texts only; no token, cookie or secret enters the DOM), K re-checked (no log line added; the new tests carry mock texts only). No new finding.

Ticket-mention pass: 2026-12-10, diff `e6cc96a..` (WP-M59-01/02, ADR-0085 — `GET /api/v1/tickets/mentionable` behind `ticket.comment`, `mentions` (uuid array, max 20, zod-validated) on the two comment routes, event `ticket.mentioned`, migration `0093`) — areas A and B re-checked: one route added, session and permission guarded, the author id comes from the session; a mention is kept only for active users holding `ticket.read` (resolved server-side, client ids are never trusted) so no ticket leaks to a user who cannot open it. C: no raw SQL, the ids pass `z.string().uuid()` and drizzle parameters; D: names render as React text nodes, no HTML; the history payload stays out of the public status and the send view. Self-review by the implementing agent; `.security/findings.md` is gitignored and was not changed.

readiness-offer pass: 2026-12-16, diff `98d34b07..` (WP-M70-01 — the offer of a running week follows the end of the duty, ADR-0088) — areas A and B re-checked in full (the route table of the API is unchanged: `POST /api/v1/oncall/shifts/:id/offer` keeps its `oncall.admin` preHandler, `POST /api/v1/oncall/shifts/:id/claim` keeps its `oncall.confirm` preHandler and the membership of the pool or of the group is checked in the service, `GET /api/v1/oncall/offers` keeps its `oncall.read` preHandler — no new route, no public capability, no bearer scope and no session handling changed; the client route table is unchanged as well), C re-checked for the changed files (`apps/api/src/oncall/service.ts`: the offer, the claim and the list of the offers compare the `ends_at` of the row with the current instant instead of its `starts_at` — every value is bound by drizzle, no request value enters a query, no SQL is interpolated and no migration was added; the target of the offer is read through the bound selects of the pool and of the group, an unknown group is refused with `400 invalid_target` and the new error code `oncall_shift_ended` carries no value), D re-checked for the changed web modules (the weekly plan, the dialog of the shift, the offered shifts and the answer block render the period of the shift, the state and the texts of the interface — no token, no secret, no cookie and no contact value enters the DOM), E, F, G, I and J unchanged in this diff (no outbound request, no secret, no upload, no compose file and no workflow change — the rows keep the SHA of their last pass), H re-run (`npm audit --omit=dev` reports 2 advisories in the tree of this branch — `cross-spawn` 7.0.6 (critical) and `semver` 7.8.5 (moderate); no dependency changed in this diff, so the tree keeps its state) and K re-checked (no log line added; the answers carry the period of the shift, the state and the machine keys only — no contact value and no IP; the new tests carry mock names, mock group names and `example.invalid` addresses only). No new finding.

public-tile pass: 2026-12-17, diff `c36ff47b..` (WP-M71-05b — the public tile route of the map: `apps/api/src/maps/tiles.ts`, `apps/api/src/tickets/status.ts`, `apps/api/src/tickets/object-ticket.ts`, `apps/api/src/index.ts`, `packages/shared/src/schemas/ticket.ts`, the map component, the two public pages, the two locale files and the two tests) — areas A and B re-checked in full (the route table gains `GET /api/v1/public/map-tiles/:capability/:z/:x/:y.png`: a **public** route without a session and without a permission — the key is the capability in the path, an HMAC over the ticket and the deadline of the visibility of its position, signed with `SESSION_SECRET` and compared with `timingSafeEqual` (the pattern of the iCal token); a malformed, a forged and an expired capability, a ticket without a visible position and a tile outside the window around the visible position answer the **same** `404 tile_capability_invalid`, so the route tells a caller neither whether a ticket exists nor where the position of the colleague lies; the route serves only the tiles around the visible position — a capability is no open tile proxy for the internet; the session handling is unchanged and the internal route of the tiles keeps its `ticket.read`), C re-checked for the changed files (the path parameter of the capability is checked against the HMAC before anything is read, the three numbers of the tile are checked against the zoom level (0…19) and the range of the level, the position of the ticket is read through a drizzle-bound `eq`/`gt` select — no request value enters a query, a template or a path, and the address of the source is never taken from the request), D re-checked for the changed web files (the component asks the public route with the capability of the ticket and the pages pass the field of the answer; the capability enters the DOM only as the address of the tile of the map — no secret of the instance, no cookie and no credential enters the DOM), E re-checked (the tiles stay same-origin, so the CSP of the app stays `default-src 'self'`; the answer of the tile carries `cache-control: no-store`, so no shared cache may store a copy of it), F re-checked (`SESSION_SECRET` is the HMAC key of the capability: it is never answered, never logged and never stored in a row), G, I and J unchanged in this diff (no upload, no compose file and no workflow change — the rows keep the SHA of their last pass), H re-run (`npm audit --omit=dev` reports 2 advisories in the tree of this branch — `cross-spawn` 7.0.6 (critical) and `semver` 7.8.5 (moderate); no dependency changed in this diff, so the tree keeps its state) and K re-checked (no log line carries the capability, a coordinate, a name or a token: the framework writes no request line for the route (the `LogController` of the server), the protocol of the instance records the route pattern and never the URL, and the answers of the API carry the machine codes only; the new tests carry mock UUIDs, mock numbers and `example.org` addresses only). No new finding.

## Coverage

| Area | Status | checked-at |
| --- | --- | --- |
| A Authentication | complete (own-topic-test pass: the new own-topic route stays session-guarded only and the user id comes from the session; status-admin pass: the four new admin routes stay session-guarded, no session handling changed; transition-administration pass: the four new admin routes stay session-guarded as well; transition-ui pass: no session handling changed, the client route `/admin/transitions` only wraps the page in the existing `RequireSession`; ntfy-subscription pass: no session handling changed, the existing ntfy subscription route stays session-guarded only and takes the user id from the session; ticket-number-counter pass: the diff adds no route and changes no session handling — the migration and the Drizzle mirror of the ticket-number counter are DDL only; password-reset pass: the session of the plugin reads the flag of the one-time password per request, the guard of the session and the permission guard answer `403 { code: 'password_change_required' }` while the flag is set, and the two exemptions (`GET /api/v1/me`, `PATCH /api/v1/users/me`) are the only routes that stay reachable — the login, the logout and the cookie handling are unchanged); readiness-technician pass: no new route and no session handling changed, the readiness calendar makes no request of its own any more; internal-comment pass: no session handling changed — the new route reads the user of the session and answers `401 session_invalid` without one; display-settings pass: no session handling changed — the new route reads the session and answers `401 session_invalid` without one; shift-history pass: no session handling changed — the new route reads the session and answers `401 session_invalid` without one; web-push pass: no session handling changed — the route table is unchanged and the card of the settings page uses the existing session-guarded routes of WP-M14-124; web-push-transport pass: no session handling changed — the diff touches the transport of the channel only; the order-of-the-list pass: no session handling changed — the diff adds no route, and the locale of the sender in the test message and in the verification code comes from the session row; readiness-view pass: no route and no session handling changed in the diff — the diff touches the web app only, so the session guard of the server stays as it is; portal-brake pass: no new route and no session handling changed — the two write routes of the portal stay public capability routes without a session, and the three new answers (`400 captcha_required`, `409 registration_suspicious`, `409 password_reset_suspicious`) are refused before anything is written ; readiness-offer pass: no session handling changed — the offer, the claim and the list of the offers read the user of the session as before and answer `401 session_invalid` without one; public-tile pass: no session handling changed — the new route is a public capability route without a session, and the guards of the other routes are untouched; position-sharing pass: no session handling changed — the three new ticket routes read the user of the session and answer `401 session_invalid` without one, the public tile route is a capability route without a session and reads no session at all) | 3378c322 |
| B Autorisation | complete (own-topic-test pass: the route table gains `POST /api/v1/notifications/accounts/ntfy/test` behind the session only, no permission key and no bearer scope; status-admin pass: the route table gains `GET`, `POST`, `PATCH`, `DELETE /api/v1/admin/statuses[/:key]` with the `settings.read`/`settings.write` preHandler, no public capability and no bearer scope; transition-administration pass: the route table gains the four `/api/v1/admin/transitions[/:id]` rows with the same guards; transition-ui pass: the API route table is unchanged, the client route table gains `/admin/transitions` behind `RequireSession`; ntfy-subscription pass: no new route, the subscription route stays session-guarded only with no permission key and no bearer scope; ticket-number-counter pass: the route table is unchanged — no new route, no permission key and no bearer scope; password-reset pass: the route table gains `POST /api/v1/users/:id/password` behind the `user.write` preHandler, no public capability and no bearer scope; the user list stays behind `user.read`); readiness-technician pass: the route table is unchanged — the shift list and the members route stay behind `oncall.read`, no new permission key and no bearer scope; internal-comment pass: the route table gains `POST /api/v1/tickets/:ticketNo/comments/internal` behind the `ticket.comment.internal` preHandler, no public capability and no bearer scope; display-settings pass: the route table gains `GET /api/v1/settings/display` behind the `ticket.read` preHandler, no public capability and no bearer scope; shift-history pass: the route table gains `GET /api/v1/oncall/shifts/:id/history` behind the `oncall.read` preHandler, no public capability and no bearer scope; web-push pass: the route table is unchanged — no new route, no permission key and no bearer scope; web-push-transport pass: the route table is unchanged — no new route, no permission key and no bearer scope; the order-of-the-list pass: the route table is unchanged — no new route, no new permission key and no bearer scope, the list route keeps its `requireScopeOrPermission` preHandler and the branding routes keep their permissions; readiness-view pass: no route, no permission key and no bearer scope changed in the diff — the diff touches the web app only; portal-brake pass: the route table is unchanged — the challenge route of WP-M2-07b is reused by the portal and gains no route, the two write routes keep their `publicRateLimit()` config and no session-guarded route, permission key or bearer scope changed ; readiness-offer pass: the route table is unchanged — `POST /api/v1/oncall/shifts/:id/offer` keeps its `oncall.admin` preHandler, `POST /api/v1/oncall/shifts/:id/claim` keeps its `oncall.confirm` preHandler with the membership of the pool or of the group checked in the service, and `GET /api/v1/oncall/offers` keeps its `oncall.read` preHandler; no new route, no new permission key and no bearer scope; public-tile pass: the route table gains `GET /api/v1/public/map-tiles/:capability/:z/:x/:y.png` — a public route without a session and without a permission, the key is the HMAC capability of the ticket in the path; the route serves only the tiles around the visible position and every failure answers the same `404 tile_capability_invalid`, so it is no oracle; position-sharing pass: the route table gains `GET /api/v1/tickets/:ticketNo/location` behind `ticket.read`, `POST …/location/share` and `POST …/location/decline` behind the new permission `ticket.location`, `GET /api/v1/maps/tiles/:z/:x/:y.png` behind `ticket.read` and the public `GET /api/v1/public/map-tiles/:capability/:z/:x/:y.png` — the share is bound to the colleague of the request (another colleague gets `403 forbidden`), a closed request `409 location_request_closed`, and the public route answers one code for every failure) | 3378c322 |
| C Injection | complete (own-topic-test pass: the new select reads the `externalId` column under the session-bound `eq` pair and the request body is never parsed; re-checked for the changed files at the transition-administration pass: the two bodies pass through the local request schemas, the `:id` path parameter is format-checked by `z.uuid()` before any select and otherwise enters only a drizzle-bound `eq`, every insert/update/delete and both existence probes bind their values through drizzle, an unknown status key answers before any write and a duplicate `(from_status, event_key)` maps SQLSTATE 23505 to `409 transition_duplicate`; transition-ui pass: the page binds both status keys to `ticketStatusKeySchema` and the event key to `ticketTransitionEventKeySchema` before it sends the body and never assembles SQL, a path or a URL from client input; ntfy-topic pass: `newNtfyTopic()` is 128 random hex bits from `node:crypto`, `storeAccount` and `ntfyRecipients` keep every value drizzle-bound, no interpolation and no new select; ntfy-subscription pass: the new select reads the `external_id` column only under the session-bound `eq` pair, the provisioning write is the drizzle-bound upsert of `storeAccount`, the GET carries no body and no parameter at all; ticket-number-counter pass: the diff touches the database layer only — migration `0048_ticket_no_counter_global.sql` is literal SQL without a request value, `next_ticket_no()` allocates over the constant key `global`, the Drizzle mirror binds no new value and the integration spec writes the mock numbers `ST-1999-0001` and the allocated ones only; password-reset pass: the `:id` path parameter of the reset is format-checked by `z.uuid()` before the select, every write binds its values through drizzle, the generated password enters no query and the migration is literal SQL without a request value); readiness-technician pass: the shift list reads the distinct `user_id` values of the range through one drizzle-bound `inArray` select of `users`, no request value enters a template, a path or a URL and the contract validates every row; internal-comment pass: the body passes through the zod schema of the comment route before anything is written, the path parameter is format-checked by `ticketNoSchema` before the select, and the insert of the event binds its values through drizzle; display-settings pass: the colour of the row is read through a drizzle-bound select of the settings key, the body of the update passes through the zod schema before anything is written — a hex value of the form `#rrggbb` — and the write binds its values through drizzle; shift-history pass: the `:id` path parameter is format-checked by `z.uuid()` before the select, the events are read through drizzle-bound selects and the raw payload never leaves the reader; web-push pass: the row of the channel is read through a drizzle-bound `eq`, the endpoint of a device travels through the existing schema of the unsubscribe route and no value enters a template, a path or a URL; web-push-transport pass: the endpoint of a device reaches the library unchanged and the name of a transport failure passes a filter of up to 64 characters in `^[A-Z][A-Z0-9_]{2,63}$` — a machine name only, a capability url can never match it; the order-of-the-list pass: the order of the list is a SQL fragment over column references only — `${tickets.priority}` and `${tickets.status}` — and the `order` and `direction` values are the enum members of the shared contract, so no request value enters a query; the direction of the history is checked against 'asc'/'desc' before it answers, the row is written through the drizzle-bound upsert and the attachment name of the CSV export of the statistics carries a validated `YYYY-MM-DD` date only; readiness-view pass: no file of the API changed in the diff, so no request value reaches a query; portal-brake pass: migration `0094_public_attempt_dimensions.sql` is literal DDL without a request value, the account dimension of an attempt is the SHA-256 hex before it enters the drizzle-bound insert of `reportThrottle`, and both window counts read the IP and the account under drizzle-bound `eq` pairs — no query and no template ever holds an address ; readiness-offer pass for `apps/api/src/oncall/service.ts`: the offer, the claim and the list of the offers compare the `ends_at` of the row with the current instant instead of its `starts_at` — every value is bound by drizzle, no request value enters a query, no SQL is interpolated and no migration was added; public-tile pass for the changed files: the path parameter of the capability is checked against the HMAC before anything is read, the three numbers of the tile are checked against the zoom level and the range of the level, the position of the ticket is read through a drizzle-bound `eq`/`gt` select and the address of the tile source is never taken from the request; position-sharing pass for the changed files: the body of the share passes the zod contract (latitude −90…90, longitude −180…180, an accuracy between 0 and 10 000 m) before anything is written, every value of the new services is bound through drizzle (no SQL template, no interpolation), the migration `0104` is literal DDL without a request value, the address of the tile source is never taken from the request and the position of the ticket is read through a drizzle-bound `eq`/`gt` select) | 3378c322 |
| D Frontend | complete (transition-ui pass: the page renders the row identity and the machine keys only, no token, secret, cookie or account value enters the DOM and the PWA stores nothing new; password-reset pass: the panel of the one-time password shows the plaintext once and copies it into the clipboard by the request of the office — no hash, no token and no cookie enters the DOM, and the form of the own password never renders the old password); readiness-technician pass: the calendar renders the given and the family name of the technician of a shift (the e-mail only as the fallback of an empty name), and without the permission `oncall.read_names` no name enters the DOM; internal-comment pass: no file of the web app changed in this diff; display-settings pass: no file of the web app changed in this diff; internal-comment-colour pass: the page renders the colour as the background of a swatch — no token, secret or cookie enters the DOM; internal-comment-offline pass: the predicate of the write matches the route of the internal comment and the public comment route stays outside; internal-comment-view pass: the checkbox of the internal comment appears only with the key `ticket.comment.internal` — the hiding is cosmetic, the guard of the route stays the only enforcement point; shift-history pass: the dialog renders the names the answer carries and, without the permission `oncall.read_names`, no name enters the DOM; web-push pass: the card renders the texts of the interface only — the public key of the server and the key of the browser never enter the DOM, the private key never reaches the browser; web-push-transport pass: only interface texts changed — no value of a device enters the DOM; the order-of-the-list pass: the pages render interface texts and the values of the branding, the shared row menu renders the actions of a row — no token, no secret, no cookie and no contact value enters the DOM, and the list page reads no longer `GET /api/v1/settings/display`; readiness-view pass: the pages render interface texts, the ticket number and the names of the own session only — no token, no secret, no cookie and no contact value of another user enters the DOM; portal-brake pass: the portal page renders the honeypot as an input without a label, without a tab stop and with `sr-only` and the texts of the two locales, and the solved Altcha payload stays inside the browser — no token, secret, cookie or capability value enters the DOM ; readiness-offer pass for the weekly plan, the dialog of the shift and the answer block: they render the period of the shift, the state and the texts of the interface — no token, no secret, no cookie and no contact value enters the DOM; public-tile pass for the changed web files: the component asks the public route with the capability of the ticket and the pages pass the field of the answer — the capability enters the DOM only as the address of the tile of the map, and the PWA stores nothing new; position-sharing pass for the changed web files: the panel and the comment area render the texts of the interface, the name of the colleague and the accuracy — no token, no secret, no cookie and no coordinate of another colleague enters the DOM; the capability of the public tile enters the DOM only as the address of the tile of the map, and the PWA stores nothing new) | 3378c322 |
| E HTTP-Hardening | complete (outbound ntfy request carries a timeout, WP-M14-53; outbound web-push request carries a socket timeout of ten seconds, WP-M14-176; portal-brake pass: the answers of the two write routes stay the error envelope of §3.7 with machine codes — the captcha answer names the field path `verification` — and the availability answer and the answer of an account token keep `cache-control: no-store`; public-tile pass: the tiles stay same-origin — the CSP of the app stays `default-src 'self'` — and the answer of the public tile carries `cache-control: no-store`, so no shared cache may store a copy of it; position-sharing pass: the tiles stay same-origin — the CSP of the app stays `default-src 'self'` — and the answers of the public page and of the public tile carry `cache-control: no-store`; the position rides only on the answer while it is visible) | 3378c322 |
| F Secrets/Config | complete (no gh-secret CLI run — compose + workflows read; re-checked at the ntfy-timeout pass; password-reset pass: the plaintext of the one-time password is answered once, is never stored in a row, never logged and never answered a second time — the write-only rule of ADR-0005 holds for the reset as well; web-push pass: the private VAPID key stays write-only — the trio is handed to the channel of the server and never to an answer, the key is never logged; web-push-transport pass: the private VAPID key is handed to the library and never to an answer, a log line or the repository; portal-brake pass: `ALTCHA_SECRET` is read from the environment and handed to `verifyAltchaPayload` for one comparison — it is never answered, never logged, never stored in a row and never in the repository; public-tile pass: `SESSION_SECRET` is the HMAC key of the capability of the public tile route — it is never answered, never logged and never stored in a row; position-sharing pass: `SESSION_SECRET` is the HMAC key of the capability of the public tile — it is never answered, never logged and never stored in a row; `MAP_TILE_USER_AGENT` is the name of the instance in the request of the tile server and holds no secret) | 3378c322 |
| G Files/Uploads | complete (re-checked for the changed files; position-sharing pass for the changed files: no upload path changed — a position is a row of the database and never a file, the photo path of the comment route is unchanged and the name of a photo file never carries a coordinate) | 3378c322 |
| H Dependencies | complete (npm audit: the runtime tree is clean — `npm audit --omit=dev` reports 0; the advisories are dev-only build tools and are not installed in the runtime image; ticket-number-counter pass: no dependency changed in this diff, but `npm audit --omit=dev` now reports 4 advisories — 1 high in `@fastify/static` (authorization bypass and route-guard bypass through non-canonical URL paths and path traversal) reached through `@fastify/swagger-ui`, and 3 moderate in the transitive `glob`/`minimatch`; the finding is open in `.security/findings.md` and the fix is a dependency bump of its own; password-reset pass: no dependency changed in this diff, `npm audit --omit=dev` reports the same 4 advisories (1 high in `@fastify/static`, 3 moderate in the transitive `glob`/`minimatch`) — the finding stays open in `.security/findings.md`; internal-comment pass: no dependency changed in this diff, `npm audit --omit=dev` reports the same 4 advisories — 1 high in `@fastify/static`, 3 moderate in the transitive `glob`/`minimatch` — the finding stays open in `.security/findings.md`; display-settings pass: no dependency changed in this diff, `npm audit --omit=dev` reports the same 4 advisories — the finding stays open in `.security/findings.md`; web-push pass: no dependency changed in this diff, `npm audit --omit=dev` reports the same 4 advisories — 1 high in `@fastify/static`, 3 moderate in the transitive `glob`/`minimatch` — the finding stays open in `.security/findings.md`; web-push-transport pass: no dependency changed in this diff, `npm audit --omit=dev` reports the same 4 advisories — the finding stays open in `.security/findings.md`); readiness-view pass: no dependency changed in this diff — `npm audit --omit=dev` reports the same 4 advisories and the finding stays open in `.security/findings.md`; portal-brake pass: no dependency changed in this diff, and `npm audit --omit=dev` reports 0 advisories in root, `apps/api`, `apps/web` and `packages/shared` — the 4 advisories of the earlier passes are gone since the `@fastify/swagger-ui` bump of the pentest pass installed `@fastify/static` 10.1.2, so the finding of SEC-022 is closed ; readiness-offer pass: no dependency changed in this diff — `npm audit --omit=dev` reports 2 advisories in the tree of this branch (`cross-spawn` 7.0.6 critical, `semver` 7.8.5 moderate); public-tile pass: no dependency changed in this diff — `npm audit --omit=dev` reports the same 2 advisories, the tree keeps its state; position-sharing pass: no dependency changed in this diff — `npm audit --omit=dev` reports the same 2 advisories in the tree (`cross-spawn` 7.0.6 critical, `semver` 7.8.5 moderate)) | 3378c322 |
| I Docker/Compose | complete (ntfy-topic pass: the `backup` service mounts `ntfydata` read-only, no host port added, no secret on a command line) | 4abe93f |
| J CI/CD | complete | 249c8a006e472e77fd58bfc855fa8caf578fecdf |
| K Logging/PII | complete (re-checked for the changed files at the transition-administration pass: no log line, no contact value, the answer carries the row identity, the two machine keys, the event key, the stored `condition` record, the `active` flag and the `updatedAt` timestamp only; transition-ui pass: no log line, the page test carries mock machine keys, mock UUIDs and an
`example.com` e-mail only; ntfy-topic pass: no log line touched, the specs carry mock topics
only and the adapter keeps logging the topic of a send (deviation recorded in
`.security/findings.md`); ntfy-subscription pass: no log line touched, the tests; position-sharing pass: no log line of the diff carries a coordinate, a name, a token or an address — the framework writes no request line for the public tile route, the protocol of the instance records the route pattern and never the URL, and the entries of the history carry the name of the colleague and the time but never the position)
| 3378c322 |

Missing scanners: none needed — the repo ships `npm audit` (used); no dedicated
secret scanner is configured (covered by compose/workflow reads; a future
pass may add one).

## Repeat run

- `checked-at` = audit SHA above. On a repeat: `git diff --name-only <SHA>..HEAD`.
- A and B are always re-checked in full.
- C–K: re-check only the files that changed in that diff.
- `fixed` findings: re-check their fundstelle only if it changed in that diff.
- H re-runs `npm audit`; J re-checks dependabot config.
