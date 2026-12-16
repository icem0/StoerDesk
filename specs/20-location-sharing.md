# 20 — The position of a colleague

**Chapter:** new chapter (the position of a colleague), with the changes of the
escalation (§8), the data model (§4) and the RBAC (§3)
**Scope:** ~250 lines
**Status:** authoritative for phase 71 — it carries the content of ADR-0089 and
is the spec of the work packages `WP-M71-01 … WP-M71-03`.
`PLAN.md` §16 (phase 71) is the binding summary.

The office wants to know where the technician is when a fault is reported: a
position in the ticket, on a map, on the phone of the colleague. The colleague
decides — he alone. This chapter describes the request for a position
(workflow action), the answer of the colleague (the app on his phone) and the
map of the instance that shows the answer.

The emergency rule of `PLAN.md` §2 holds unchanged: a position is no emergency
call path, the 112 notice stays visible on every public page and no other
emergency number enters the product text.

## §20.1 The scope

In scope:

- the action `request_location` in the catalogue of the actions (§7.5) — the
  office configures it in the rule of a stage like every other action
  (ADR-0087),
- the request as a task in the inbox of the colleague and as a message over
  the channels he chose (ADR-0037),
- the answer of the colleague: the position of the browser, once, after his tap
  and after the permission of the browser,
- the map of the instance: the tiles from a proxy of the API, the marker of the
  position in the ticket view,
- the retention of the positions and their absence everywhere else.

Out of scope:

- a continuous track of a position — a PWA cannot track in the background and
  native apps are out of scope (`PLAN.md` §1),
- the position of a person who did not agree — there is no way to ask for one
  without his tap,
- the position in the customer views, in the exports, in the statistics and in
  the messages,
- the route tracking of a vehicle or of a device.

## §20.2 The action `request_location`

The action joins `ESCALATION_ACTION_TYPES`
(`packages/shared/src/schemas/escalation-config.ts`) and the CHECK of the
action types (`escalation_actions_type_check`) — the same way `capture_text`
came in with migration `0098`.

Its configuration:

| Field     | Meaning                                                              |
| --------- | -------------------------------------------------------------------- |
| `target`  | the colleague who is asked: `user`, `pool`, `group` or `assigned`    |
| `minutes` | the time the request waits for the answer (default 30, maximum 1440) |

The action carries its own condition like every action (§7.5): an action whose
condition does not match does not run.

The dispatcher (`apps/api/src/escalation/actions.ts`) writes the request and
the task of the colleague:

1. The target is resolved like the target of a `notify` action
   (`apps/api/src/escalation/distribution.ts`): a `user` and a `group` name one
   colleague, a `pool` names every member of the pool, `assigned` names the
   technician of the ticket.
2. One request per colleague is written (`location_requests`) with the ticket,
   the rule, the colleague and the deadline.
3. The colleague gets a task in his inbox (`notification_items`) and a message
   over the channels he chose — the deep link opens the ticket of the request.

A rule that fires twice (the minute scan) writes one request per colleague and
per ticket: an open request of the same colleague is not written again, the
deadline stays.

## §20.3 The data model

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
| `expires_at`           | the deadline of the request                                  |
| `answered_at`          | the time of the answer (nullable)                            |
| `created_at`           | the time of the request                                      |

`locations` — the answer of the colleague:

| Column        | Meaning                                                      |
| ------------- | ------------------------------------------------------------ |
| `id`          | UUID                                                         |
| `ticket_id`   | the ticket                                                   |
| `request_id`  | the request the position answers                             |
| `user_id`     | the colleague who shared his position                        |
| `latitude`    | the latitude, a double precision number (`double precision`) |
| `longitude`   | the longitude, a double precision number                     |
| `accuracy_m`  | the accuracy in metres the browser reported (nullable)       |
| `captured_at` | the time the browser read the position                       |
| `created_at`  | the time the server received the position                    |

The rows of `locations` are append-only: a second answer to the same request is
a new row and the newest one is shown. The request of §20.2 is not a column of
the ticket — the request and the answer have their own history.

## §20.4 The routes and the permissions

| Route                                             | Meaning                                       | Permission        |
| ------------------------------------------------- | --------------------------------------------- | ----------------- |
| `GET /api/v1/tickets/:ticketNo/location`          | the request and the position of the ticket    | `ticket.read`     |
| `POST /api/v1/tickets/:ticketNo/location/share`   | the answer of the colleague with the position | `ticket.location` |
| `POST /api/v1/tickets/:ticketNo/location/decline` | the refusal of the colleague                  | `ticket.location` |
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

## §20.5 The colleague's side

The ticket view of the colleague shows the open request of the ticket:

- a panel „Standort freigeben“ with the text of the request (the name of the
  colleague of the office, the time of the request),
- the button „Standort freigeben“ and the button „Nicht freigeben“,
- the note that the position is shared once, now, and that the office sees it
  in the ticket.

The press of „Standort freigeben“:

1. the app asks the browser for the position
   (`navigator.geolocation.getCurrentPosition` with a timeout of 30 seconds
   and the highest accuracy the device allows),
2. a refusal of the browser, a timeout and an error of the device lead to the
   refusal path — nothing is sent,
3. the position is sent to the share route and the panel shows „Standort
   geteilt um 14:32“.

The refusal writes „Standort nicht freigegeben“ into the history of the
ticket — the office sees that the colleague was asked and what he decided,
without a position.

## §20.6 The office's side

The ticket view of the office shows:

- the request with its state: „wartet auf die Freigabe“ (with the deadline),
  „freigegeben um …“, „nicht freigegeben“, „keine Antwort“,
- the marker of the position on the map — the last answer of the colleague,
- the link „Karte öffnen“ to the map app of the device (the way of WP-M62-01),
  so the office reaches the position even without a tile source.

The history of the ticket carries an internal entry for every answer:
„Standort geteilt von …“ with the time, „Standort nicht freigegeben von …“.
The entry is internal — a customer never sees a position of a colleague.

## §20.7 The map of the instance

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

The CSP of the app stays as it is (`default-src 'self'`): the tiles come from
the same origin. The API sends its own headers for `/api/`.

## §20.8 Data protection and retention

- A position is personal data of a colleague (Art. 4 GDPR). It belongs to the
  ticket and to nothing else.
- The position never reaches the customer views, the status page of the QR
  code, the portal of the customer, the CSV exports, the statistics, the
  dashboard, the webhooks and the messages.
- The share is an entry of the ticket history and an entry of the protocol of
  the instance (`audit_events`, ADR-0071).
- The retention job (`apps/api/src/jobs/privacy-retention.ts`) deletes the
  positions of a **closed** ticket after the configured window
  (`privacy.location_retention_months`, default 3 months). The request is
  deleted with the position.
- The record of processing of the instance (ADR-0081) names the feature: the
  position of a colleague, the purpose (the way to the fault), the retention
  and the right of the colleague to refuse.

## §20.9 The limits of the browser

| Limit                                     | Consequence                                                       |
| ----------------------------------------- | ----------------------------------------------------------------- |
| The geolocation needs a secure context    | HTTPS — the deployment has it (`PLAN.md` §4)                      |
| The browser asks for the permission       | the app cannot read a position without the tap of the colleague   |
| A PWA cannot track in the background      | the position is a snapshot, never a track                         |
| iOS asks for the home screen for the push | the colleague installs the app (the Web Push needs the same)      |
| The position is useless without network   | the share is not queued offline                                   |
| The tile policy of the source             | the operator configures the source; the attribution stays visible |
