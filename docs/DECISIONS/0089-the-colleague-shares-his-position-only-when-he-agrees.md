# ADR-0089: The colleague shares his position only when he agrees

- Status: accepted
- Date: 2026-12-16
- Stakeholders: office, administration, technicians
- Amends: ADR-0087 (the catalogue of the actions), ADR-0073 (the press of a stage)

## Context

The owner asked for a position in the ticket:

> „prüfe mal ob man nicht eine Aktion unter Workflow definieren kann die heißt
> Standort teilen … geht das mit den Mobiltelefonen? dass man in OpenStreetView
> eine Karte anzeigen kann, um anzuzeigen wo sich der Kollege befindet … aber
> nur wenn er das aktiviert! also eine Stufe unter Workflow, die heißt Standort
> freigeben … und dann eine Aktion auslöst, die Standortfreigabe (GPS) heißt“

Three things of the request are separable: a **workflow action** that asks a
colleague for his position, a **stage** of the chain that carries this action,
and a **map** in the ticket that shows the position of the colleague.

The repository knows none of the three today:

- The catalogue of the actions (§7.5) has `notify`, `webhook`, `history`,
  `status_change`, `assign`, `notify_reporter`, `readiness_note` and
  `capture_text`. There is no action that asks a person for something.
- The ticket stores no position. `objectLocation` is the **address** of the
  object (street, number, postcode, city) — a text of the building, not a
  position of a person.
- The ticket view has no map. WP-M62-01 decided that the address of the object
  opens the map app of the device and explicitly wrote „no embedded map“.
- The app answers with `default-src 'self'; img-src 'self' data:; connect-src
'self'` (the nginx template of the PWA). An embedded OpenStreetMap frame or
  a tile loaded from `tile.openstreetmap.org` is **blocked** by that policy
  today.

The browser side is the reason for the design: a PWA can read a position with
`navigator.geolocation`, but only

- in a **secure context** (HTTPS — the deployment has it, `PLAN.md` §4),
- **in the foreground** — there is no background geolocation for a PWA, a
  continuous track needs a native app and native apps are out of scope
  (`PLAN.md` §1),
- **after the permission of the user** — the browser asks, the app cannot ask
  for it silently,
- and — on iOS — only after the app was added to the home screen, the same
  requirement the Web Push of the instance already has.

## Decision

1. **The request for a position is an action of the workflow:**
   `request_location` joins the catalogue of §7.5 and is offered by the editor
   of the actions in the rule of **every** stage — like `capture_text`
   (ADR-0087), the name of the stage says nothing about what it does. The
   stage „Standort freigeben“ is a stage like every other one: the office adds
   it to the chain, its button is its label (ADR-0073) and the action of its
   rule asks the technician for his position.
2. **The action names its target and its visibility.** The target is one
   technician, a readiness pool, a user group or the technician of the ticket
   (`assigned`) — the same target kinds the `notify` and the `assign` action
   know. The visibility is the time the position is shown to the readers of
   the ticket (default **30 minutes**). The action writes a **request**, not a
   position: nothing is known before the colleague answers.
3. **Who sees the button is a condition, not a property of the action.** The
   action itself is free to configure for everybody; the **condition of the
   rule** decides who sees the button of the stage. The new leaf
   `assignedToMe` („Zugewiesener Techniker = angemeldeter Benutzer“) matches
   when the signed-in user is the technician of the ticket. The condition of a
   rule of a stage is its display condition (ADR-0073): the button stands only
   for the assigned technician, and the server refuses the press of everybody
   else (`stage_not_available`). The minute scan of the escalation knows no
   signed-in user, so the leaf never matches there — the rule fires through
   the press of the assigned technician and through nothing else.
4. **The colleague decides — always.** The request is a task in his inbox
   and a message over the channels he chose (ADR-0037). He opens the ticket
   and taps „Standort freigeben“; a **confirmation** names the visibility (30
   minutes), the deletion deadline and the circle of recipients before
   anything is read; the browser asks for the permission, and only then the
   position is sent. A refusal of the browser, a refusal in the app and a
   silent timeout are three answers of the same kind: the history says that
   the position was **not** shared. No position of a person exists in the
   system without his tap.
5. **A position is a snapshot, never a track.** The app reads the position
   once, at the moment of the tap, with the accuracy the browser reports. The
   feature keeps no route, no history of positions and no position of a person
   who did not agree. A PWA cannot track in the background and native apps are
   out of scope (`PLAN.md` §1).
6. **The map is served by the instance.** The tiles come from a **proxy** of
   the API (`GET /api/v1/maps/tiles/:z/:x/:y.png`), which fetches them
   server-side from the configured source (`MAP_TILE_URL`). The CSP of the app
   stays `default-src 'self'` — no `frame-src`, no `img-src` for a foreign
   host. The tile server therefore never sees the IP address of the browser,
   and the area of the colleague does not leave the instance as a request of
   the browser. The map shows the attribution of the source
   („© OpenStreetMap contributors“ for the standard source). The public page
   of the QR code has no session: it carries a **short-lived capability** of
   the ticket (an HMAC over the ticket and its deadline) and the public tile
   route answers only the tiles around the visible position — a capability is
   no open tile proxy for the internet.
7. **The circle of recipients is everyone who may see the ticket — the
   QR-code users of the object included.** The purpose of the feature is that
   the colleague does not have to explain where he is and when he arrives: he
   clicks „Standort teilen“, and the reader of the ticket sees on the map
   where he is and that he is on his way. The public status page of the QR
   code therefore carries the position like the ticket view does — while the
   visibility lasts. The confirmation names this circle explicitly, so the
   colleague knows that his position reaches the reporter of the fault.
8. **There is one deadline: the deletion.** The position stays invisible after
   the visibility and is deleted after the deadline of the instance — the
   window the administration sets under `/admin/legal`, counting from the
   **closing of the ticket** (the same start as the other retention windows of
   the instance). The position belongs to the ticket and to nothing else: never
   to the CSV exports, to the statistics, to the webhooks or to the push
   message. The share is an entry of the ticket history and an entry of the
   protocol of the instance (ADR-0071).
9. **A comment can carry a position.** The comment of a ticket carries text,
   a photo or a position — one of them or all three. The switch „nur intern“
   (ADR-0034) applies to **everything** the comment carries: set, the text,
   the photo and the position stay in the house; not set, all three are for
   everybody who may see the ticket. A comment with a position asks once more
   before it is sent: the confirmation names the storage time of the position
   and the consent of the colleague.
10. **The share needs the network.** A position that is minutes old is of no
    use, so the button of the colleague says so instead of queueing the reading
    offline. The request itself waits in the inbox of the colleague until its
    deadline.

## Consequences

- The office configures the whole feature under „Workflow“: the action in the
  rule of the stage, the stage in the chain of the workflow, the target of the
  action and the visibility of the position. No code, no deployment.
- The technician keeps the control: the app asks, he decides, the browser
  asks again. The office sees a request that waits and later the position —
  or the refusal.
- The reader of the ticket sees where the technician is — the reporter over
  the QR code included. The confirmation names this circle, so the technician
  knows it before he agrees.
- The instance needs a tile source for the map. Without one the map is a
  plain link to the map app of the device (the way of WP-M62-01) and the
  feature works without a map.
- The tile usage policy of the OpenStreetMap Foundation is a matter of the
  operator: the standard server is for light use, the operator configures a
  source (a self-hosted tile server or a service of the operator) and the
  attribution stays visible.
- The positions of the tickets are personal data of a colleague. The privacy
  notice of the instance (ADR-0081) names the feature in the record of
  processing; the storage guard of the web app is unaffected, because the
  position never reaches a storage of the browser.

## Alternatives rejected

- **An embedded OpenStreetMap frame** (`openstreetmap.org/export/embed.html`):
  it needs `frame-src https://www.openstreetmap.org` in the CSP of the app, it
  hands the area of the colleague to a third party and it does not work
  without a connection to the internet.
- **Tiles loaded by the browser** from `tile.openstreetmap.org`: the same leak
  (the tile request carries the IP of the browser and the area of the
  colleague) and it needs `img-src`/`connect-src` for a foreign host.
- **A continuous track of the technician**: needs a native app (out of
  scope), a much larger data protection burden and a permanent storage of the
  movements of a person — the request of the owner asks for a position in a
  ticket, not for a track.
- **The position as a column of the ticket**: the position belongs to a
  request and has an own history (a request may be answered, refused and
  expired); the column would lose the answer of the colleague.
- **The position of the ticket of the customer**: a position of a colleague
  could stay in the house and reach only the office. The owner wants the
  other way: the reporter over the QR code shall see where the technician is,
  so the position reaches every reader of the ticket — and the confirmation
  names this circle before the colleague agrees.
