# WP-M71-03: the map of the instance

format: ctx-256k
status: planned
depends-on: WP-M71-02
phase: 71
context-budget: 46k tokens
spec: specs/20-location-sharing.md §20.6–§20.9
spec-lines: 90
changed-lines: 430

files-read:

- PLAN.md §3, §4, §17
- specs/20-location-sharing.md
- docs/DECISIONS/0089-the-colleague-shares-his-position-only-when-he-agrees.md
- apps/api/src/config/env.ts
- apps/api/src/jobs/privacy-retention.ts
- apps/web/src/features/tickets/ticket-detail-helpers.ts
- apps/web/src/features/tickets/ticket-detail-page.tsx
- apps/web/src/i18n/locales/de/ticket.json

files-write:

- apps/api/src/config/env.ts
- apps/api/src/maps/tiles.ts
- apps/api/src/maps/routes.ts
- apps/api/src/jobs/privacy-retention.ts
- apps/api/src/settings/privacy.ts
- apps/web/src/features/tickets/location-map.tsx
- apps/web/src/features/tickets/ticket-detail-page.tsx
- apps/web/src/i18n/locales/de/ticket.json
- apps/web/src/i18n/locales/en/ticket.json
- .env.example
- apps/api/src/maps/**tests**/tiles.integration.spec.ts
- apps/web/src/features/tickets/**tests**/location-map.test.tsx

interfaces:

- `GET /api/v1/maps/tiles/:z/:x/:y.png` — one tile of the map
- the settings `MAP_TILE_URL`, `MAP_TILE_ATTRIBUTION`, `MAP_TILE_USER_AGENT`
- the setting `privacy.location_retention_months`
- the error code `map_disabled`

## Task

The position of the colleague is in the ticket (WP-M71-02). This package draws
it on a map — the map of the instance, not of a third party
(`specs/20-location-sharing.md` §20.6–§20.9).

1. **The configuration** (`apps/api/src/config/env.ts`, `.env.example`):
   `MAP_TILE_URL` (a template with `{z}`, `{x}` and `{y}`), `MAP_TILE_ATTRIBUTION`
   and `MAP_TILE_USER_AGENT`. Without `MAP_TILE_URL` the map is off: the route
   answers `404 map_disabled` and the ticket view shows the link to the map app
   of the device only (the way of WP-M62-01).
2. **The proxy** (`apps/api/src/maps/tiles.ts`, `apps/api/src/maps/routes.ts`):
   `GET /api/v1/maps/tiles/:z/:x/:y.png` fills the configured template with the
   three numbers — the route validates them (`z` 0…19, `x` and `y` in the
   range of the zoom level) and **never** proxies an arbitrary address. The
   server sends the name of the instance as the user agent, keeps the tile in
   the memory of the process for a short time and gives the attribution of the
   source as a header. The route needs the permission `ticket.read`.
3. **The CSP stays as it is.** The tiles come from the same origin
   (`/api/`), so `default-src 'self'` of the app stays untouched — no
   `frame-src` and no `img-src` for a foreign host. The API sends its own
   headers for `/api/`.
4. **The map** (`apps/web/src/features/tickets/location-map.tsx`): a component
   without a library of its own — the tiles are `<img>` elements of the same
   origin, the component computes the tile of the position, draws the marker
   and places the attribution of the source. The component answers nothing when
   no position is there; a broken tile leaves the attribution and the link to
   the map app of the device.
5. **The ticket view** (`apps/web/src/features/tickets/ticket-detail-page.tsx`):
   the map stands under the state of the request; the link „Karte öffnen“
   opens the map app of the device with the position (Apple Maps on iOS and
   macOS, Google Maps otherwise — the way of WP-M62-01).
6. **The retention** (`apps/api/src/settings/privacy.ts`,
   `apps/api/src/jobs/privacy-retention.ts`): the setting
   `privacy.location_retention_months` (default 3 months) and the step of the
   retention job that deletes the positions and the requests of a **closed**
   ticket after the window. A ticket that is open keeps its position.
7. **The texts** in the namespace `ticket` (de/en) — the attribution, the
   link, the notice that the map needs a tile source and the new error code.

## Non-goals

- No map library, no vector map, no routing, no layers, no measuring.
- No tile source of its own: the operator configures one (ADR-0089).
- No change of the CSP of the app, no frame of a third party.
- No position of a colleague in the customer views or in the exports.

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

- Files changed: the environment schema and `.env.example`, the proxy of the
  tiles and its route, the retention setting and the step of the job, the map
  component, the ticket view, the texts of `ticket` (de/en), the tests.
- Interfaces added: the route of the tiles, the settings of the map, the
  setting of the retention, the error code `map_disabled`.
- Verified: the commands of the acceptance.
- Follow-up WP: none — the phase 71 is closed with this package.
- Open question: the tile cache lives in the memory of the process; a disk
  cache in the volume of the uploads is the alternative for an instance with a
  thin connection — a separate package when the operator asks for it.
