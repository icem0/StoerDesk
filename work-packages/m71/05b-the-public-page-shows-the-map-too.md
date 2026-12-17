# WP-M71-05b: the public page shows the map too

format: ctx-256k
status: done
depends-on: WP-M71-05
phase: 71
context-budget: 44k tokens
spec: specs/20-location-sharing.md §20.7, §20.9
spec-lines: 70
changed-lines: 518

files-read:

- PLAN.md §3, §4, §17
- specs/20-location-sharing.md
- docs/DECISIONS/0089-the-colleague-shares-his-position-only-when-he-agrees.md
- docs/SECURITY-PLAN.md
- apps/api/src/maps/tiles.ts
- apps/api/src/oncall/ical.ts
- apps/api/src/tickets/status.ts
- apps/api/src/tickets/object-ticket.ts
- apps/web/src/features/tickets/location-map.tsx

files-write:

- apps/api/src/maps/tiles.ts
- apps/api/src/tickets/status.ts
- apps/api/src/tickets/object-ticket.ts
- apps/api/src/index.ts
- apps/web/src/features/tickets/location-map.tsx
- apps/web/src/features/tickets/status-page.tsx
- apps/web/src/features/tickets/object-ticket-page.tsx
- packages/shared/src/schemas/ticket.ts
- apps/web/src/i18n/locales/de/ticket.json and apps/web/src/i18n/locales/en/ticket.json
- docs/SECURITY-PLAN.md
- apps/api/src/maps/**tests**/public-tiles.integration.spec.ts
- apps/web/src/features/tickets/__tests__/location-map.test.tsx

interfaces:

- `GET /api/v1/public/map-tiles/:capability/:z/:x/:y.png` — one tile for the public page
- the field `tileCapability` of the public answer
- the error code `tile_capability_invalid`
- `tileCapabilityFor(ticketId, visibleUntil, secret)` / `verifyTileCapability(token, secret, now?)`
- `mapTileOf(latitude, longitude, zoom)` / `isMapTileNear(latitude, longitude, z, x, y)`
- `readVisiblePosition(database, ticketId, now?)`

## Task

The public status page and the public ticket view of the object show the
marker of the position and the link into the map app of the device, but no
map: the tile route of WP-M71-04 needs the permission `ticket.read` and the
public pages have no session. This package gives the public pages the map —
without turning the instance into an open tile proxy (§20.9).

1. **The capability** (`apps/api/src/maps/tiles.ts`): a short-lived token over
   the ticket and the deadline of the visibility of its position — an HMAC
   signed with the secret of the instance, compared with `timingSafeEqual`,
   the pattern of the iCal token (`apps/api/src/oncall/ical.ts`). The
   capability is bound to the ticket **and** to the deadline of the
   visibility: after it the token is worthless. A malformed or forged token
   answers `404 tile_capability_invalid`.
2. **The public route** (`apps/api/src/maps/tiles.ts`): `GET /api/v1/public/map-tiles/:capability/:z/:x/:y.png`
   resolves the capability, reads the visible position of that ticket and
   serves **only the tiles around it** — a window of a few tiles per zoom
   level, not the whole world. The numbers are validated as in the internal
   route (`z` 0…19, `x` and `y` in the range of the zoom level), and only
   the configured template is filled — the route never proxies an arbitrary
   address. The tile comes from the same source and the same cache as the
   internal route; the attribution rides on the answer as before.
3. **The public answers** (`apps/api/src/tickets/status.ts`,
   `apps/api/src/tickets/object-ticket.ts`,
   `packages/shared/src/schemas/ticket.ts`): the answer carries the capability
   **only while the position is visible**. Without a visible position there is
   no capability in the answer — the page then shows the marker and the link
   into the map app of the device and asks for no tile.
4. **The public pages** (`apps/web/src/features/tickets/location-map.tsx`,
   `status-page.tsx`, `object-ticket-page.tsx`): the map component loads the
   tiles of the public route when the page has a capability, and falls back
   to the marker without a background when it has none. The CSP of the app
   stays `default-src 'self'` — the tiles come from the same origin.
5. **The texts** in the namespace `ticket` (de/en) — the notice that the map
   is not available without a tile source and the new error code.

**Security:** this package adds a **public** route. Read `docs/SECURITY-PLAN.md`
first (the areas A and B are always re-checked: the route table, the guards,
the capability). The route must answer nothing without a valid capability,
must not reveal whether a ticket exists, and must not serve a tile outside the
window of the visible position.

## Non-goals

- No change of the internal tile route of WP-M71-04 — the public route is a
  second, narrower one.
- No map of the internal ticket view — it has the tiles since WP-M71-04.
- No change of the visibility or of the deadline — WP-M71-03 and WP-M71-06.
- No position in a comment — WP-M71-07.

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

- Files changed: the capability and the public route
  (`apps/api/src/maps/tiles.ts`), the two public answers
  (`apps/api/src/tickets/status.ts`, `apps/api/src/tickets/object-ticket.ts`),
  the server (`apps/api/src/index.ts` — the public tile route registers no
  request line in the log, because the capability is a secret in the path),
  the shared contract (`packages/shared/src/schemas/ticket.ts`), the map
  component and the two public pages (`apps/web/src/features/tickets/`), the
  texts of `ticket` (de/en), the tests
  (`apps/api/src/maps/__tests__/public-tiles.integration.spec.ts`,
  `apps/web/src/features/tickets/__tests__/location-map.test.tsx`) and the
  bookkeeping (`CHANGELOG.md`, `PLAN.md` §16, `docs/REPO-MAP.md`,
  `docs/repo-map/api.md`, `docs/repo-map/api-tickets.md`,
  `docs/repo-map/shared.md`, `docs/repo-map/web-features.md`,
  `docs/SECURITY-PLAN.md`, `work-packages/README.md`).
- Interfaces added: the route `GET /api/v1/public/map-tiles/:capability/:z/:x/:y.png`,
  the field `tileCapability` of the public answer (with the schema
  `tileCapabilitySchema`), the error code `tile_capability_invalid`, the
  helpers `tileCapabilityFor` / `verifyTileCapability` / `mapTileOf` /
  `isMapTileNear` / `readVisiblePosition` and the constants
  `PUBLIC_MAP_TILE_PATH` / `TILE_CAPABILITY_INVALID` / `MAP_TILE_WINDOW`.
- Files outside the list of the package: `apps/api/src/index.ts` and
  `docs/SECURITY-PLAN.md` — both are added to the list of this package.
  The server carries the `LogController` of Fastify, because the capability is
  a secret in the path of the request and the request line of the framework
  would write it into the log of the instance; the security plan carries the
  pass of this diff (areas A and B in full, C–K for the files the diff
  touched) and the new row of the route table — `AGENTS.md` asks for it after
  every change of a route. The two locale files stand in one line of the list,
  as in WP-M71-01.
- Verified: the commands of the acceptance — `npm run typecheck --workspaces
  --if-present`, `npm run lint` (0 errors, 44 warnings — all of them before
  this package), `npm run test:run` (388 files, 2737 tests), `npm run
  i18n:check`, `npm run wp:check`. The new integration test fails before the
  change (the route and the helpers do not exist) and passes after it (7
  cases); the two new cases of the component test fail before the change (the
  public route is unknown) and pass after it.
- Security (`docs/SECURITY-PLAN.md`, areas A, B, C, D, E and K): the route
  table gains the public tile route — a capability route without a session and
  without a permission; the capability is an HMAC over the ticket and the
  deadline of the visibility, compared with `timingSafeEqual` (the pattern of
  the iCal token); a malformed, a forged and an expired capability, a ticket
  without a visible position and a tile outside the window around the visible
  position answer the **same** `404 tile_capability_invalid`, so the route is
  no oracle for the existence of a ticket and for the position of the
  colleague; the tile comes from the configured source and the cache of the
  process like the internal route, and the answer carries
  `cache-control: no-store`; the capability never enters a log line — the
  framework writes no request line for the route (the `LogController` of the
  server), the protocol of the instance records the route pattern and never
  the URL, and the answer of the API carries no coordinate, no name and no
  token.
- Follow-up WP: WP-M71-07 (the position in the comment) — the file exists in
  this commit.
- Open question: the access log of the reverse proxy in front of the instance
  writes the whole path of a request, so the capability of the tile route
  lands in the log of the operator — the same as the status token, the QR
  token and the iCal token of the other public routes. The capability is short
  lived (it ends with the visibility of the position) and grants only the
  tiles around that position. The nginx template of the web image was not
  touched (it is not in the list of this package); a decision of the owner may
  follow.
