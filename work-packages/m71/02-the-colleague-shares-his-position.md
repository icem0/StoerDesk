# WP-M71-02: the colleague shares his position

format: ctx-256k
status: planned
depends-on: WP-M71-01
phase: 71
context-budget: 50k tokens
spec: specs/20-location-sharing.md §20.4–§20.6, §20.8
spec-lines: 120
changed-lines: 480

files-read:

- PLAN.md §3, §6, §17
- specs/20-location-sharing.md
- docs/DECISIONS/0089-the-colleague-shares-his-position-only-when-he-agrees.md
- packages/shared/src/schemas/ticket.ts
- packages/shared/src/permissions.ts
- apps/api/src/locations/service.ts
- apps/api/src/tickets/detail.ts
- apps/api/src/tickets/internal-actions.ts
- apps/web/src/features/tickets/ticket-detail-page.tsx
- apps/web/src/features/tickets/use-internal-actions.ts
- apps/web/src/i18n/locales/de/ticket.json

files-write:

- packages/shared/src/schemas/ticket.ts
- apps/api/src/locations/service.ts
- apps/api/src/locations/routes.ts
- apps/api/src/tickets/detail.ts
- apps/api/src/db/schema.ts
- apps/api/src/db/migrations/0104_location_requests.sql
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
- the table `locations`

## Task

The request of the workflow exists (WP-M71-01). This package builds the
**answer**: the routes of the API, the panel on the phone of the colleague and
the state of the request in the ticket view of the office
(`specs/20-location-sharing.md` §20.4–§20.6).

1. **The table of the answers** (`apps/api/src/db/schema.ts`, migration
   `0104_location_requests.sql`): `locations` with the columns of §20.3 — the
   ticket, the request, the colleague, the latitude, the longitude, the
   accuracy, the time the browser read the position and the time the server
   received it. The rows are append-only; the newest row is the answer that
   the ticket shows.
2. **The routes** (`apps/api/src/locations/routes.ts`):
   - `GET /api/v1/tickets/:ticketNo/location` — the request of the ticket with
     its state and the newest position; the permission `ticket.read`; a
     position of a colleague is **never** part of the public routes, of the
     status page of the QR code or of the portal of the customer,
   - `POST /api/v1/tickets/:ticketNo/location/share` — the answer with the
     position; the permission `ticket.location`; the colleague must be the one
     the request names (`403 forbidden`), the request must be open
     (`409 location_request_closed`), the numbers are checked
     (`400 invalid_request`),
   - `POST /api/v1/tickets/:ticketNo/location/decline` — the refusal; the same
     permission and the same rules.
3. **The service** (`apps/api/src/locations/service.ts`): the answers write the
   state of the request (`accepted`, `declined`), the time of the answer and
   an **internal** entry into the history of the ticket („Standort geteilt von
   …“ / „Standort nicht freigegeben von …“). A request whose deadline is past
   is `expired` and answers `409 location_request_closed`.
4. **The detail answer** (`apps/api/src/tickets/detail.ts`): the ticket carries
   the request of the position with its state, the deadline, the time of the
   answer and — for the office — the newest position of the colleague. The
   customer views read the same service and never see the position.
5. **The panel of the colleague** (`apps/web/src/features/tickets/location-share-panel.tsx`):
   the open request of the ticket is a panel with the button „Standort
   freigeben“ and the button „Nicht freigeben“. The press of the first button
   reads the position with `navigator.geolocation.getCurrentPosition` (timeout
   30 seconds), sends it and shows „Standort geteilt um 14:32“. A refusal of
   the browser, a timeout and an error lead to the refusal path — nothing is
   sent. The panel is only shown to the colleague the request names.
6. **The state in the ticket view** (`apps/web/src/features/tickets/ticket-detail-page.tsx`):
   the office sees „wartet auf die Freigabe“ with the deadline, „freigegeben
   um …“, „nicht freigegeben“ und „keine Antwort“.
7. **The texts** in the namespace `ticket` (de/en) — the panel, the buttons,
   the states and the two error codes.

## Non-goals

- No map and no tile — WP-M71-03.
- No offline queue of a position: a position that is minutes old is of no use
  (§20.1).
- No continuous track, no route, no history of positions.
- No position of a colleague in the customer views, in the exports, in the
  statistics or in the messages.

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

- Files changed: the shared contract of the answer, the service, the routes,
  the detail answer, the schema and the migration `0104`, the panel of the
  colleague, the ticket view, the texts of `ticket` (de/en), the tests.
- Interfaces added: the three routes of the location, the error codes
  `location_request_not_found` and `location_request_closed`, the table
  `locations`.
- Verified: the commands of the acceptance.
- Follow-up WP: WP-M71-03 (the map of the instance) — the file exists in this
  commit.
- Open question: the retention of the positions is a setting of the
  administration (`privacy.location_retention_months`) and lands with the
  retention job in WP-M71-03.
