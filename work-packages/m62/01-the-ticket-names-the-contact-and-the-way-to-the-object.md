# WP-M62-01: the ticket names the contact and the way to the object

format: ctx-256k
status: done
depends-on: WP-M2-18a, WP-M51-03
phase: 62
milestone: m62
context-budget: 35k tokens
spec: PLAN.md §14, specs/13-ui.md §14.1–§14.2
spec-lines: 60
changed-lines: 300

files-read:

- PLAN.md §3, §7, §14, §17
- specs/13-ui.md §14.1–§14.2
- apps/api/src/tickets/detail.ts
- apps/web/src/features/tickets/ticket-detail-page.tsx
- apps/web/src/features/tickets/ticket-detail-helpers.ts
- packages/shared/src/schemas/ticket.ts

files-write:

- packages/shared/src/schemas/ticket.ts
- apps/api/src/tickets/detail.ts
- apps/api/src/tickets/**tests**/detail.integration.spec.ts
- apps/web/src/features/tickets/ticket-detail-page.tsx
- apps/web/src/features/tickets/ticket-detail-helpers.ts
- apps/web/src/features/tickets/**tests**/ticket-detail-address.test.tsx
- apps/web/src/i18n/locales/de/ticket.json
- apps/web/src/i18n/locales/en/ticket.json
- docs/repo-map/api-tickets.md
- docs/repo-map/web-features.md
- work-packages/README.md
- PLAN.md

interfaces:

- `ticketDetailResponseSchema.ticket.objectStreet/objectHouseNumber/objectPostalCode/objectCity` (`string | null`)
- `formatObjectAddress(address): string`
- `mapHref(address, userAgent?): string`

## Task

The ticket view showed the name of the reporter only, although the report
already stores the phone and the e-mail of the contact (WP-M51-03) and the
object carries its address (`objects.street` … `objects.city`). The office
therefore had to open the object or the BMAcloud mirror to call somebody back or
to find the building. On a phone the ticket was a dead end.

1. `packages/shared/src/schemas/ticket.ts`: the detail contract of the ticket
   carries the four address fields of the object next to `objectNo` and
   `objectName`. `reporterPhone` and `reporterEmail` stay as they are; they were
   already part of the answer.
2. `apps/api/src/tickets/detail.ts`: read the four columns of `objects` in the
   detail query and answer them in `ticket`.
3. `apps/web/src/features/tickets/ticket-detail-helpers.ts`:
   `formatObjectAddress` joins the parts to „Straße Hausnr., PLZ Ort“ and skips
   the missing ones; `mapHref` builds the map URL — Apple Maps on an iPhone, an
   iPad and a Mac, Google Maps on every other device. The function takes the
   user agent as an optional argument so the choice is testable.
4. `apps/web/src/features/tickets/ticket-detail-page.tsx`: the object table gets
   a row „Anschrift“ with the formatted address and a link „Karte öffnen“ that
   opens in a new tab; an empty address shows „–“ and no link. The cell
   „Meldender“ shows the phone as a `tel:` link and the e-mail as a `mailto:`
   link under the name, so a phone dials or writes in one tap.
5. `de`/`en` of `ticket.json` carry the two new keys `detail.field.address` and
   `detail.openMap`.
6. `apps/web/src/features/tickets/__tests__/ticket-detail-address.test.tsx`
   covers the address line, the device choice of the map and the three links in
   the rendered page; the API integration test asserts the four address fields
   in the detail answer.

## Non-goals

- No embedded map, no map SDK and no API key: no request leaves the browser
  before the reporter or the office taps the link.
- No change to the report form, the public views or the BMAcloud sync.
- No redesign of the detail page; the existing tables keep their shape.

## Acceptance

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run test:run
npm run wp:check
npm run i18n:check
```

Expected result: all green; `ticket-detail-address.test.tsx` fails before step 3
and passes after it.

## Handoff

- Files changed: the contract and the detail read (shared + API), the two
  helpers, the detail page, both locales, the new web test, the API integration
  test and the module tables.
- Interfaces added: the four `object*` address fields of the ticket detail and
  `formatObjectAddress`/`mapHref` in the web helpers.
- Verified: typecheck, the new web test (5 cases) and the rendered page.
- The phone number is cleaned of spaces and separators for the `tel:` target,
  the displayed value stays as the reporter typed it.
- Open question: none.
