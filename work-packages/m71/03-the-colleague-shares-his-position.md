# WP-M71-03: the colleague shares his position

format: ctx-256k
status: done
depends-on: WP-M71-02
phase: 71
context-budget: 52k tokens
spec: specs/20-location-sharing.md §20.5–§20.7
spec-lines: 110
changed-lines: 560

files-read:

- PLAN.md §3, §6, §17
- specs/20-location-sharing.md
- docs/DECISIONS/0089-the-colleague-shares-his-position-only-when-he-agrees.md
- packages/shared/src/schemas/ticket.ts
- packages/shared/src/index.ts
- apps/api/src/locations/service.ts
- apps/api/src/tickets/detail.ts
- apps/api/src/tickets/internal-actions.ts
- apps/web/src/features/tickets/ticket-detail-page.tsx
- apps/web/src/features/tickets/use-internal-actions.ts

files-write:

- packages/shared/src/schemas/location.ts
- packages/shared/src/index.ts
- packages/shared/src/schemas/ticket.ts
- apps/api/src/locations/service.ts
- apps/api/src/locations/routes.ts
- apps/api/src/tickets/detail.ts
- apps/web/src/features/tickets/location-share-panel.tsx
- apps/web/src/features/tickets/ticket-detail-page.tsx
- apps/web/src/i18n/locales/de/ticket.json
- apps/web/src/i18n/locales/en/ticket.json
- apps/api/src/locations/**tests**/location.routes.integration.spec.ts
- apps/web/src/features/tickets/**tests**/location-share-panel.test.tsx

interfaces:

- `GET /api/v1/tickets/:ticketNo/location` — the request and the position
- `POST /api/v1/tickets/:ticketNo/location/share` — the answer with the position
- `POST /api/v1/tickets/:ticketNo/location/decline` — the refusal
- the error codes `location_request_not_found`, `location_request_closed`

## Task

The request of the workflow exists (WP-M71-01) and the button stands for the
assigned technician (WP-M71-02). This package builds the **answer**: the
routes of the API, the panel on the phone of the colleague and the state of
the request in the ticket view (§20.5–§20.7).

1. **The contract** (`packages/shared/src/schemas/location.ts`, new): the body
   of the answer (`latitude`, `longitude`, `accuracy?`, `capturedAt`), the
   state of the request and the answer of the detail route. The file is
   registered in the barrel `packages/shared/src/index.ts`; the shared schemas
   are the one place the web app and the API read.
2. **The routes** (`apps/api/src/locations/routes.ts`):
   - `GET /api/v1/tickets/:ticketNo/location` — the request of the ticket with
     its state, the deadline, the time of the answer and the position while it
     is visible; the permission `ticket.read`,
   - `POST /api/v1/tickets/:ticketNo/location/share` — the answer with the
     position; the permission `ticket.location`; the colleague must be the one
     the request names (`403 forbidden`), the request must be open
     (`409 location_request_closed`), the numbers are checked
     (`400 invalid_request`),
   - `POST /api/v1/tickets/:ticketNo/location/decline` — the refusal; the same
     permission and the same rules.
3. **The service** (`apps/api/src/locations/service.ts`): the answer writes the
   state of the request (`accepted`, `declined`), the time of the answer, the
   position with `visible_until` (the visibility of the action, default 30
   minutes) and an **internal** entry into the history of the ticket
   („Standort geteilt von …“ / „Standort nicht freigegeben von …“). A request
   whose deadline is past is `expired` and answers `409 location_request_closed`.
4. **The detail answer** (`apps/api/src/tickets/detail.ts`): the ticket carries
   the request of the position with its state and — while the visibility lasts
   — the position of the colleague. The customer views read the same service
   and never see the position (the public view is WP-M71-05).
5. **The panel of the colleague** (`apps/web/src/features/tickets/location-share-panel.tsx`,
   new): the open request of the ticket is a panel with the button „Standort
   freigeben“ and the button „Nicht freigeben“. The press of the first button
   opens the **confirmation**: the visibility (30 minutes), the deletion
   deadline and the circle of recipients („für alle, die das Ticket sehen
   dürfen — auch für die Betrachter über den QR-Code“) — and only after the
   consent the app reads the position with `navigator.geolocation.getCurrentPosition`
   (timeout 30 seconds). A refusal of the browser, a timeout and an error lead
   to the refusal path — nothing is sent. The panel is only shown to the
   colleague the request names.
6. **The state in the ticket view** (`apps/web/src/features/tickets/ticket-detail-page.tsx`):
   the office sees „wartet auf die Freigabe“ with the deadline, „freigegeben
   um …“, „nicht freigegeben“ and „keine Antwort“.
7. **The texts** in the namespace `ticket` (de/en) — the panel, the buttons,
   the confirmation, the states and the two error codes.

## Non-goals

- No map and no tile — WP-M71-04.
- No public view — WP-M71-05.
- No deletion of the positions — WP-M71-06.
- No position in a comment — WP-M71-07.
- No offline queue of a position: a position that is minutes old is of no use
  (§20.1).

## Acceptance

Run and report the exact commands:

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run test:run
npm run i18n:check
npm run wp:check
```

Expected result: all green; the new test fails before the change and passes
after it.

## Handoff

- Files changed: the shared contract of the answer
  (`packages/shared/src/schemas/location.ts`, registered in the barrel), the
  event types `location_shared` and `location_declined` in the list of the
  internal entries of the history (`packages/shared/src/schemas/ticket.ts`),
  the service (`apps/api/src/locations/service.ts`), the routes
  (`apps/api/src/locations/routes.ts`), the detail answer
  (`apps/api/src/tickets/detail.ts`), the panel of the colleague
  (`apps/web/src/features/tickets/location-share-panel.tsx`), the ticket view
  (`apps/web/src/features/tickets/ticket-detail-page.tsx`), the texts of
  `ticket` (de/en) and the two tests.
- Interfaces added: the three routes of the location, the error codes
  `location_request_not_found` and `location_request_closed`, the shared
  schemas `locationShareBodySchema`, `locationRequestStateSchema`,
  `locationPositionSchema`, `ticketLocationResponseSchema` and
  `ticketLocationSchema`, the service functions `readLocationRequests`,
  `readTicketLocation`, `shareLocation` and `declineLocation`.
- Verified: the commands of the acceptance — typecheck, lint, 2704 tests,
  `i18n:check` (3235 keys in de and en) and `wp:check`. The two new test files
  fail without the implementation (15 cases) and pass with it (9 API cases, 6
  web cases).
- Follow-up WP: WP-M71-04 (the map), WP-M71-05 (the public view), WP-M71-06
  (the deadline), WP-M71-07 (the position in the comment) — every file exists
  in this commit.
- Open question: the deadline of the deletion is the setting of WP-M71-06; the
  confirmation of this package names the default until then
  (`LOCATION_RETENTION_MONTHS_DEFAULT`, three months).
- Open question: the permission `ticket.location` is carried by the roles
  `office` and `admin` (WP-M71-01) — a technician of the role `oncall` has to
  get it granted by the administration before he can answer a request. The
  matrix of the roles lives in `packages/shared/src/permissions.ts`, which this
  package does not touch.
