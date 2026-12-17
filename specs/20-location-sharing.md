# 20 — The position of a colleague

**Chapter:** new chapter (the position of a colleague), with the changes of the
escalation (§8), the data model (§4) and the RBAC (§3)
**Scope:** ~330 lines
**Status:** authoritative for phase 71 — it carries the content of ADR-0089 and
is the spec of the work packages `WP-M71-01 … WP-M71-07`.
`PLAN.md` §16 (phase 71) is the binding summary.

The office wants to know where the technician is when a fault is reported: a
position in the ticket, on a map, on the phone of the colleague. The colleague
decides — he alone. This chapter describes the request for a position
(workflow action), the answer of the colleague (the app on his phone), the map
of the instance that shows the answer and the position as an attachment of a
comment.

The emergency rule of `PLAN.md` §2 holds unchanged: a position is no emergency
call path, the 112 notice stays visible on every public page and no other
emergency number enters the product text.

## §20.1 The scope

In scope:

- the action `request_location` in the catalogue of the actions (§7.5) — the
  office configures it in the rule of a stage like every other action
  (ADR-0087); the colleague who **presses** the stage shares **his own**
  position, the action names no target (WP-M71-08),
- two ways of the share: a **fixed point** (`static`, once, no history) or a
  **location history** (`track`) for the configured minutes while the app of
  the colleague stays open (WP-M71-08),
- the condition leaf `assignedToMe` — the button of the stage stands for the
  assigned technician only,
- the request as a task in the inbox of the colleague and as a message over
  the channels he chose (ADR-0037),
- the answer of the colleague: the position of the browser, once, after his
  tap, after the confirmation and after the permission of the browser,
- the map of the instance: the tiles from a proxy of the API, the marker of the
  position in the ticket view **and** in the public status page of the QR code,
- the position as an attachment of a comment,
- the retention of the positions and their absence everywhere else.

Out of scope:

- a track in the **background** — a PWA cannot report a position while the
  page is closed or the phone is locked, and native apps are out of scope
  (`PLAN.md` §1); the location history of §20.2 runs only in the foreground,
- the position of a person who did not agree — there is no way to ask for one
  without his tap,
- the position in the CSV exports, in the statistics, in the webhooks and in
  the messages,
- the route tracking of a vehicle or of a device.

## §20.2 The action `request_location`

The action joins `ESCALATION_ACTION_TYPES`
(`packages/shared/src/schemas/escalation-config.ts`) and the CHECK of the
action types (`escalation_actions_type_check`) — the same way `capture_text`
came in with migration `0098`.

Its configuration (WP-M71-08 — the owner decided on 2026-12-17: „das Ziel ist
immer derjenige der drauf drückt“):

| Field     | Meaning                                                                                                      |
| --------- | ------------------------------------------------------------------------------------------------------------ |
| `mode`    | `static` — the current position once, as a fixed point without history (default); `track` — the location history |
| `minutes` | the length of the location history (default 30, maximum 1440) — only for `track`                             |

The action names **no target**: the colleague who presses the stage shares his
own position, nobody else's. A stored action of the former shape keeps working
— its `target` is ignored.

The action carries its own condition like every action (§7.5): an action whose
condition does not match does not run.

The dispatcher (`apps/api/src/escalation/actions.ts`) writes **one request for
the presser** (`location_requests`) with the mode and the minutes of the action
and a short deadline of 15 minutes for his confirmation. No message and no task
in the inbox are written — the colleague stands in the ticket view he just
pressed. The minute scan of the escalation knows no presser and opens nothing.
A second press while the request still waits writes no second one.

A **fixed point** stays visible in the ticket (with its time) until the deadline
of the deletion (§20.9). A **location history** sends a further point every 30
seconds — sooner after 50 metres — while the ticket view of the colleague stays
open, and ends after its minutes or when the colleague ends it
(„Verlauf beenden“). The map draws the points as a trail.

## §20.3 The condition leaf `assignedToMe`

The action is free to configure for everybody; **who sees the button is a
condition**. The condition of a rule of a stage is its display condition
(ADR-0073): the button stands in the ticket view when one of the rules of the
stage matches the ticket as it stands before the press, and the server
refuses the press otherwise (`stage_not_available`).

The new leaf `assignedToMe` („Zugewiesener Techniker = angemeldeter Benutzer“)
matches when the signed-in user is the technician of the ticket
(`tickets.assigned_user_id`):

- the leaf needs a new fact, `assignedUserId`, in `EscalationFacts` — the
  facts of the escalation carry the ticket, not the reader. The press of the
  stage knows the user (`stage-entry.ts`), the minute scan does not.
- without the fact the leaf never matches — the rule of the scan fires
  nothing. A rule with the leaf therefore fires **only** through the press of
  the assigned technician.
- the leaf takes the boolean operators `eq` and `ne` like `assigned` and
  `paused`.

The condition builder of the administration (`escalation-condition-builder.tsx`)
offers the leaf like every other field of §7.4.

## §20.4 The data model

Two tables, both new (migration `0104`):

`location_requests` — the request of the workflow:

| Column                 | Meaning                                                      |
| ---------------------- | ------------------------------------------------------------ |
| `id`                   | UUID (UUID v7 as the default, §6)                            |
| `ticket_id`            | the ticket of the request                                    |
| `rule_key`             | the rule that asked                                          |
| `action_key`           | the action that asked                                        |
| `user_id`              | the colleague who is asked                                   |
| `requested_by_user_id` | the colleague of the office who pressed the stage (nullable) |
| `status`               | `pending`, `accepted`, `declined`, `expired`                 |
| `mode`                 | `static` or `track` — the mode of the action (WP-M71-08)     |
| `minutes`              | the length of the history — empty for a fixed point          |
| `expires_at`           | the deadline of the request                                  |
| `answered_at`          | the time of the answer (nullable)                            |
| `created_at`           | the time of the request                                      |

`locations` — the position of the colleague:

| Column          | Meaning                                                           |
| --------------- | ----------------------------------------------------------------- |
| `id`            | UUID                                                              |
| `ticket_id`     | the ticket                                                        |
| `request_id`    | the request the position answers (nullable for a comment)         |
| `user_id`       | the colleague who shared his position                             |
| `latitude`      | the latitude, a double precision number (`double precision`)      |
| `longitude`     | the longitude, a double precision number                          |
| `accuracy_m`    | the accuracy in metres the browser reported (nullable)            |
| `visible_until` | the end of a location history — empty for a fixed point (WP-M71-08) |
| `captured_at`   | the time the browser read the position                            |
| `created_at`    | the time the server received the position                         |

The rows of `locations` are append-only: a second answer to the same request is
a new row and the newest one is shown. The request of §20.2 is not a column of
the ticket — the request and the answer have their own history.

## §20.5 The routes and the permissions

| Route                                             | Meaning                                       | Permission        |
| ------------------------------------------------- | --------------------------------------------- | ----------------- |
| `GET /api/v1/tickets/:ticketNo/location`          | the request and the position of the ticket    | `ticket.read`     |
| `POST /api/v1/tickets/:ticketNo/location/share`   | the answer of the colleague with the position | `ticket.location` |
| `POST /api/v1/tickets/:ticketNo/location/decline` | the refusal of the colleague                  | `ticket.location` |
| `POST /api/v1/tickets/:ticketNo/location/track`   | one further point of the running history      | `ticket.location` |
| `POST /api/v1/tickets/:ticketNo/location/stop`    | the colleague ends his history early          | `ticket.location` |
| `GET /api/v1/maps/tiles/:z/:x/:y.png`             | one tile of the map                           | `ticket.read`     |

`ticket.location` is a new permission of the catalogue
(`packages/shared/src/permissions.ts`): the right to share **his own**
position. The role `admin` and the role of the office carry it; the role
`customer` never carries it.

The share route:

- the body is `{ latitude, longitude, accuracy?, capturedAt }` — the numbers
  are checked (`latitude` in −90…90, `longitude` in −180…180, an accuracy
  between 0 and 10 000 metres),
- the colleague must be the one the request names: another colleague gets
  `403 forbidden`,
- a request that is not `pending` or that is expired gets
  `409 location_request_closed`,
- a request that does not exist gets `404 location_request_not_found`,
- the route needs the network — there is no offline queue for a position.

The refusal route writes `declined` into the request and an internal entry into
the history of the ticket. An expired request is written by the read of the
request (`expired` is derived from the deadline, the write follows).

## §20.6 The colleague's side

The colleague pressed the stage „Standort teilen“ himself (WP-M71-08). His
ticket view shows the open request as the **confirmation**:

- the way of the share — „ein fester Punkt mit Uhrzeit, ohne Verlauf“ or
  „Standortverlauf für 30 Minuten, solange diese Seite geöffnet ist“,
- the circle of recipients — „für alle, die das Ticket sehen dürfen, auch für
  die Betrachter über den QR-Code“ — and the deletion deadline,
- the button „Standort teilen“ and the button „Abbrechen“.

The press of „Standort teilen“:

1. the app asks the browser for the position
   (`navigator.geolocation.getCurrentPosition` with a timeout of 30 seconds
   and the highest accuracy the device allows),
2. a refusal of the browser, a timeout and an error of the device send
   nothing — the request waits,
3. the position is sent to the share route,
4. for a location history the panel turns into „Ihr Standortverlauf läuft bis
   …“ with the button „Verlauf beenden“; the browser reports the position
   (`watchPosition`) and the app sends a point to the track route every 30
   seconds, sooner after 50 metres. After a reload the history goes on while
   it runs.

„Abbrechen“ writes „Standort nicht freigegeben“ into the history of the ticket
— without a position.

## §20.7 The office's side and the public view

The ticket view of the office shows:

- the request with its state: „wartet auf die Bestätigung“ (with the deadline),
  „geteilt um …“, „abgebrochen“, „keine Antwort“,
- the marker of the position on the map — the newest position of the
  workflow: a fixed point with „Fester Standort von …“, a running history with
  its trail and „Standortverlauf läuft bis …“ (the view reads the ticket every
  30 seconds while the history runs); after the end of a history the view says
  „Standort geteilt (nicht mehr sichtbar)“ — an older fixed point does not come
  back,
- the link „Karte öffnen“ to the map app of the device (the way of WP-M62-01),
  so the office reaches the position even without a tile source.

The public status page of the QR code carries the same marker and the sentence
„Der Techniker ist unterwegs“ — while the position is visible. The public
route delivers a fixed point with its time and a running history while
`visible_until` lies ahead; after the end of a history the page keeps the
sentence and loses the marker. The capability of the public tiles of a fixed
point lives one hour and every load of the page signs a fresh one (§20.9). The position is a public event
of the ticket (`location_shared`), the whitelist `PUBLIC_TICKET_EVENT_TYPES`
names it.

The history of the ticket carries an entry for every answer: „Standort geteilt
von …“ with the time, „Standort nicht freigegeben von …“. The entry of the
share is **internal** — the sentence of the public page is its own thing.

## §20.8 The position as an attachment of a comment

The comment of a ticket carries text, a photo or a position — one of them or
all three:

- the switch „nur intern“ (ADR-0034) applies to **everything** the comment
  carries: set, the text, the photo and the position stay in the house; not
  set, all three are for everybody who may see the ticket — the office and the
  reporter of the fault over the QR code,
- a comment with a position asks **once more** before it is sent: the
  confirmation names the storage time of the position (the deadline of
  §20.9) and the consent of the colleague,
- the position of a comment is a **fixed point** — the current position once,
  never a location history (WP-M71-08). It rides with the comment and is never
  the position of the ticket: the history of the office links it, the public
  view of the object shows „Standort öffnen“ next to a public comment,
- the position of a comment is visible as long as the comment is visible; it
  is deleted with the deadline, the comment itself stays.

## §20.9 The map of the instance and the deadline

The map is a component of the ticket view. It needs no library of its own: the
tiles are `<img>` elements of the same origin, the component computes the tile
of the position, draws the marker and places the attribution of the source.

The proxy of the API (`GET /api/v1/maps/tiles/:z/:x/:y.png`):

- the source is configured in the environment: `MAP_TILE_URL` (a template with
  `{z}`, `{x}` and `{y}`), `MAP_TILE_ATTRIBUTION` (the text of the
  attribution) and `MAP_TILE_USER_AGENT` (the name of the instance in the
  request of the server — the tile usage policy of the OpenStreetMap
  Foundation asks for it),
- without `MAP_TILE_URL` the route answers `404 map_disabled` and the ticket
  view shows the link to the map app of the device only,
- the answer carries the attribution of the source as a header and the tile is
  cached in the memory of the process for a short time,
- the route validates the three numbers (`z` 0…19, `x` and `y` in the range of
  the zoom level) and never proxies an arbitrary address: only the configured
  template is filled.

**The tiles of the public page.** The public pages have no session, so the
route above (`ticket.read`) does not answer for them. The public answers
therefore carry a **short-lived capability** of the ticket — an HMAC over the
ticket and its deadline, signed with the secret of the instance (the pattern
of the iCal token, `apps/api/src/oncall/ical.ts`) — and the public tile route
`GET /api/v1/public/map-tiles/:capability/:z/:x/:y.png` answers it:

- the capability is bound to the ticket and to the deadline of the visibility
  of the position; after it the route answers `404 tile_capability_invalid`,
- the route serves only the tiles **around the visible position** of that
  ticket (a window of a few tiles per zoom level) — a capability is no open
  tile proxy for the internet,
- the answer of the public page carries the capability **only while the
  position is visible**; without a visible position the page shows the marker
  and the link to the map app of the device, and no tile is requested,
- the tiles still come from the proxy of the instance: the browser talks to
  the instance, the tile server never sees the address of the reader.

The CSP of the app stays as it is (`default-src 'self'`): the tiles come from
the same origin. The API sends its own headers for `/api/`.

**The deadline of the positions** is one setting of the administration:
`privacy.location_retention_months` under `/admin/legal` (default 3 months).
The clock starts at the **closing of the ticket** — the same start as the
other retention windows of the instance (`privacy.contact_retention_months`,
`privacy.photo_retention_months`). The retention job of the instance deletes
the positions and the requests of a closed ticket after the window. The
generated privacy notice names the window in its retention section.

## §20.10 Data protection and retention

- A position is personal data of a colleague (Art. 4 GDPR). It belongs to the
  ticket and to nothing else.
- The position never reaches the CSV exports, the statistics, the dashboard,
  the webhooks and the messages.
- The circle of recipients is every reader of the ticket — the colleagues with
  `ticket.read` and the reporter of the fault over the QR code. The
  confirmation of the colleague names this circle, so the consent of the
  colleague covers it.
- The share is an entry of the ticket history and an entry of the protocol of
  the instance (`audit_events`, ADR-0071).
- The record of processing of the instance (ADR-0081) names the feature: the
  position of a colleague, the purpose (the way to the fault), the deadline
  and the right of the colleague to refuse.

## §20.11 The limits of the browser

| Limit                                     | Consequence                                                       |
| ----------------------------------------- | ----------------------------------------------------------------- |
| The geolocation needs a secure context    | HTTPS — the deployment has it (`PLAN.md` §4)                      |
| The browser asks for the permission       | the app cannot read a position without the tap of the colleague   |
| A PWA cannot track in the background      | the position is a snapshot, never a track                         |
| iOS asks for the home screen for the push | the colleague installs the app (the Web Push needs the same)      |
| The position is useless without network   | the share is not queued offline                                   |
| The tile policy of the source             | the operator configures the source; the attribution stays visible |
