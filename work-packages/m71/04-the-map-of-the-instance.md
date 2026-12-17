# WP-M71-04: the map of the instance

format: ctx-256k
status: done
depends-on: WP-M71-03
phase: 71
context-budget: 46k tokens
spec: specs/20-location-sharing.md §20.9
spec-lines: 60
changed-lines: 646

files-read:

- PLAN.md §3, §4, §17
- specs/20-location-sharing.md
- specs/01-rbac.md §3.3
- docs/DECISIONS/0089-the-colleague-shares-his-position-only-when-he-agrees.md
- apps/api/src/config/env.ts
- apps/api/src/locations/routes.ts
- apps/web/src/features/tickets/ticket-detail-helpers.ts
- apps/web/src/features/tickets/ticket-detail-page.tsx
- apps/web/src/features/tickets/location-share-panel.tsx
- apps/web/src/i18n/locales/de/ticket.json
- packages/shared/src/permissions.ts

files-write:

- apps/api/src/config/env.ts
- apps/api/src/maps/tiles.ts
- apps/api/src/index.ts
- packages/shared/src/permissions.ts
- packages/shared/src/__tests__/permissions.test.ts
- specs/01-rbac.md
- apps/web/src/features/tickets/location-map.tsx
- apps/web/src/features/tickets/ticket-detail-page.tsx
- apps/web/src/i18n/locales/de/ticket.json
- apps/web/src/i18n/locales/en/ticket.json
- .env.example
- apps/api/src/maps/__tests__/tiles.integration.spec.ts
- apps/web/src/features/tickets/__tests__/location-map.test.tsx

interfaces:

- `GET /api/v1/maps/tiles/:z/:x/:y.png` — one tile of the map
- the settings `MAP_TILE_URL`, `MAP_TILE_ATTRIBUTION`, `MAP_TILE_USER_AGENT`
- the error code `map_disabled`
- the error code `map_tile_unavailable` — the source has no such tile
- the header `x-tile-attribution` — the attribution of the source

## Task

The position of the colleague is in the ticket (WP-M71-03). This package draws
it on a map — the map of the instance, not of a third party (§20.9).

1. **The configuration** (`apps/api/src/config/env.ts`, `.env.example`):
   `MAP_TILE_URL` (a template with `{z}`, `{x}` and `{y}`), `MAP_TILE_ATTRIBUTION`
   and `MAP_TILE_USER_AGENT`. Without `MAP_TILE_URL` the map is off: the route
   answers `404 map_disabled` and the ticket view shows the link to the map app
   of the device only (the way of WP-M62-01).
2. **The proxy** (`apps/api/src/maps/tiles.ts`): the module holds the source of
   the tiles, the cache of the process and the route
   `GET /api/v1/maps/tiles/:z/:x/:y.png` — it fills the configured template with
   the three numbers; the route validates them (`z` 0…19, `x` and `y` in the
   range of the zoom level) and **never** proxies an arbitrary address: only
   the configured template is filled. The server sends the name of the instance
   as the user agent, keeps the tile in the memory of the process for a short
   time and gives the attribution of the source as a header. The route needs
   the permission `ticket.read`.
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
   the map stands under the state of the request — while the visibility lasts;
   the link „Karte öffnen“ opens the map app of the device with the position
   (Apple Maps on iOS and macOS, Google Maps otherwise — the way of WP-M62-01).
6. **The texts** in the namespace `ticket` (de/en) — the attribution, the
   link, the notice that the map needs a tile source and the new error code.
7. **The role of the technicians** (`packages/shared/src/permissions.ts`,
   `specs/01-rbac.md`): the role `oncall` carries the permission
   `ticket.location` now — without the right to share his own position the
   technician of the readiness could not answer the request of the workflow at
   all. The matrix of the chapter and the count of the keys follow.

## Non-goals

- No map library, no vector map, no routing, no layers, no measuring.
- No tile source of its own: the operator configures one (ADR-0089).
- No change of the CSP of the app, no frame of a third party.
- No public view — WP-M71-05.
- No deletion of the positions — WP-M71-06.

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
  tiles and its route (registered in `apps/api/src/index.ts`), the map
  component, the ticket view, the texts of `ticket` (de/en), the matrix of the
  rights (`packages/shared/src/permissions.ts`, `specs/01-rbac.md`) and the
  tests.
- Interfaces added: the route of the tiles, the settings of the map, the
  error code `map_disabled`, the error code `map_tile_unavailable` (the source
  has no such tile) and the header `x-tile-attribution`.
- Verified: the commands of the acceptance.
- Follow-up WP: WP-M71-05 (the public view), WP-M71-06 (the deadline),
  WP-M71-07 (the position in the comment) — every file exists in this commit.
- Open question: the tile cache lives in the memory of the process; a disk
  cache in the volume of the uploads is the alternative for an instance with a
  thin connection — a separate package when the operator asks for it.
- Deviation from the file list of the package: the module of the tiles holds
  the source, the cache and the route in one file (the way of
  `apps/api/src/tickets/photos.ts`), so `apps/api/src/maps/routes.ts` is gone;
  `apps/api/src/index.ts` (the registration of the route — without it the
  route would never answer), `packages/shared/src/__tests__/permissions.test.ts`
  (the test of the matrix of the rights) and the two files of the matrix
  itself (`packages/shared/src/permissions.ts`, `specs/01-rbac.md`) joined the
  list.
