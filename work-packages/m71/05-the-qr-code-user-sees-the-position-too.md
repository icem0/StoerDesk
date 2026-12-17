# WP-M71-05: the QR-code user sees the position too

format: ctx-256k
status: done
depends-on: WP-M71-04
phase: 71
context-budget: 44k tokens
spec: specs/20-location-sharing.md §20.7
spec-lines: 45
changed-lines: 360

files-read:

- PLAN.md §3, §17
- specs/20-location-sharing.md
- docs/DECISIONS/0089-the-colleague-shares-his-position-only-when-he-agrees.md
- packages/shared/src/schemas/ticket.ts
- apps/api/src/tickets/object-ticket.ts
- apps/api/src/tickets/status.ts
- apps/web/src/features/tickets/object-ticket-page.tsx
- apps/web/src/features/tickets/status-page.tsx
- apps/web/src/features/tickets/location-map.tsx

files-write:

- packages/shared/src/schemas/ticket.ts
- apps/api/src/tickets/object-ticket.ts
- apps/api/src/tickets/status.ts
- apps/web/src/features/tickets/object-ticket-page.tsx
- apps/web/src/features/tickets/status-page.tsx
- apps/web/src/features/tickets/location-map.tsx
- apps/web/src/i18n/locales/de/ticket.json
- apps/web/src/i18n/locales/en/ticket.json
- apps/api/src/tickets/**tests**/public-location.integration.spec.ts

interfaces:

- the public event type `location_shared` in `PUBLIC_TICKET_EVENT_TYPES`
- the field `location` of the public ticket answer

## Task

The purpose of the feature: the colleague does not have to explain where he
is and when he arrives. He clicks „Standort teilen“, and **everybody who may
see the ticket** sees where he is — the reporter of the fault over the QR
code included (§20.7).

1. **The contract** (`packages/shared/src/schemas/ticket.ts`): the position
   joins the public answer of a ticket as the field `location` (the
   coordinates, the accuracy and the time until the position is visible), and
   `location_shared` joins `PUBLIC_TICKET_EVENT_TYPES` — the whitelist of the
   events a customer may see. The public event is the sentence „Der Techniker
   ist unterwegs“; the position rides with it.
2. **The public views** (`apps/api/src/tickets/object-ticket.ts`,
   `apps/api/src/tickets/status.ts`): the public answer of a ticket carries
   the position **only while `visible_until` lies ahead**. After it the answer
   keeps the sentence and loses the coordinates — the route must never deliver
   an expired position, not even in the history of the public page.
3. **The pages** (`apps/web/src/features/tickets/object-ticket-page.tsx`,
   `apps/web/src/features/tickets/status-page.tsx`): the public ticket view of
   the object (`/m/:token/tickets/:ticketNo`) and the public status page
   (`/s/:token`) show the sentence and the marker — the marker only while the
   position is visible. The map component of WP-M71-04 is reused; the public
   pages use it without a session.
4. **The texts** in the namespace `ticket` (de/en) — the sentence, the
   accuracy and the notice that the position is no longer visible.

## Non-goals

- No change of the answer of the internal ticket view — WP-M71-03.
- No tile proxy, no new map component — WP-M71-04.
- No deletion of the positions — WP-M71-06.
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

- Files changed: the public contract of the ticket
  (`packages/shared/src/schemas/ticket.ts`), the two public routes
  (`apps/api/src/tickets/object-ticket.ts`, `apps/api/src/tickets/status.ts`),
  the two public pages (`apps/web/src/features/tickets/object-ticket-page.tsx`,
  `apps/web/src/features/tickets/status-page.tsx`), the map component
  (`apps/web/src/features/tickets/location-map.tsx`), the texts of `ticket`
  (de/en), the test
  (`apps/api/src/tickets/__tests__/public-location.integration.spec.ts`) and
  the bookkeeping (`CHANGELOG.md`, `PLAN.md` §16, `docs/REPO-MAP.md`,
  `docs/repo-map/api-tickets.md`, `docs/repo-map/shared.md`,
  `docs/repo-map/web-features.md`, `work-packages/README.md`).
- Interfaces added: the public event type `location_shared` in
  `PUBLIC_TICKET_EVENT_TYPES` (the type keeps its internal framing in
  `INTERNAL_TICKET_EVENT_TYPES` — the entry of the history names the
  colleague, the public answer is the sentence), the field `location` of the
  public answer with the schema `publicTicketLocationSchema` and the type
  `PublicTicketLocation`, the helper `readPublicLocation(database, ticketId,
  now?)` of the API and the type `MapPosition` of the map component.
- Verified: the commands of the acceptance — `npm run typecheck --workspaces
  --if-present`, `npm run lint` (0 errors), `npm run test:run` (386 files,
  2719 tests), `npm run i18n:check`, `npm run wp:check`. The new integration
  test fails before the change (4 of 5 cases) and passes after it.
- Security: the answer of a capability token carries the position only while
  `visible_until` lies ahead (`docs/SECURITY-PLAN.md`, areas B, C, D, E and K:
  the route table is unchanged, the position is read with a drizzle-bound
  query over the ticket of the token, the name of the colleague and the request
  of the workflow never reach the answer, no log line and no error payload
  carries a coordinate, and both public answers answer `cache-control:
  no-store` — the narrow ticket view of an object gets the header now as well).
- Follow-up WP: WP-M71-06 (the deadline), WP-M71-07 (the position in the
  comment) — every file exists in this commit.
- Open question: the tiles of the map need the permission `ticket.read`, so
  the public pages show the marker with the link into the map app of the
  device instead of the tiles of the source. A public tile route would need a
  capability of its own — a decision of the owner, not a defect of this
  package.
