# WP-M71-07: the position as an attachment of a comment

format: ctx-256k
status: done
depends-on: WP-M71-06
phase: 71
context-budget: 46k tokens
spec: specs/20-location-sharing.md §20.8
spec-lines: 35
changed-lines: 640

files-read:

- PLAN.md §3, §6, §17
- specs/20-location-sharing.md
- docs/DECISIONS/0089-the-colleague-shares-his-position-only-when-he-agrees.md
- docs/DECISIONS/0034-the-internal-comment-stays-in-the-house.md
- packages/shared/src/schemas/ticket.ts
- packages/shared/src/schemas/location.ts
- apps/api/src/tickets/internal-actions.ts
- apps/api/src/tickets/internal.ts
- apps/api/src/tickets/detail.ts
- apps/api/src/locations/service.ts
- apps/web/src/features/tickets/ticket-detail-page.tsx
- apps/web/src/features/tickets/location-share-panel.tsx

files-write:

- packages/shared/src/schemas/ticket.ts
- apps/api/src/tickets/internal.ts
- apps/api/src/tickets/internal-actions.ts
- apps/api/src/tickets/detail.ts
- apps/api/src/locations/service.ts
- apps/web/src/features/tickets/ticket-detail-page.tsx
- apps/web/src/features/tickets/location-share-panel.tsx
- apps/web/src/i18n/locales/de/ticket.json
- apps/web/src/i18n/locales/en/ticket.json
- apps/api/src/tickets/**tests**/comment-location.integration.spec.ts
- apps/web/src/features/tickets/**tests**/comment-location.test.tsx

interfaces:

- the field `location` of the comment body
- the field `location` of an entry of the history in the detail answer
- the event type `location_shared` of a comment

## Task

The comment of a ticket carries text, a photo or a position — one of them or
all three (§20.8).

1. **The contract** (`packages/shared/src/schemas/ticket.ts`): the body of a
   comment takes an optional `location` (the coordinates, the accuracy and the
   time the browser read the position) next to the text and the photos. The
   body is shared: `commentBodySchema` — a comment with a position and without
   a text is a valid comment, so at least one of the text and the position has
   to be there.
2. **The service** (`apps/api/src/tickets/internal-actions.ts`,
   `apps/api/src/locations/service.ts`): a comment with a position writes the
   position into `locations` (without a request — the colleague shares it
   without a workflow action) and the comment into the history, in one
   transaction. The switch „nur intern“ (ADR-0034) applies to **everything**
   the comment carries: the text, the photo and the position keep the kind of
   the comment — internal or normal. A normal comment with a position therefore
   reaches the reporter of the fault over the QR code, like the text of the
   comment does.
3. **The interface** (`apps/web/src/features/tickets/ticket-detail-page.tsx`,
   `apps/web/src/features/tickets/location-share-panel.tsx`): the comment area
   carries the third attachment „Standort“ next to the text and the photo. The
   attachment reads the position with the browser and asks **once more**
   before the comment is sent: the confirmation names the storage time of the
   position (the deadline of WP-M71-06) and the consent of the colleague. A
   comment with a position and without a text is a valid comment.
4. **The texts** in the namespace `ticket` (de/en) — the attachment, the
   confirmation, the storage time and the consent.

## Non-goals

- No new kind of comment and no new event type of the history — the comment
  keeps its kind.
- No change of the workflow action — WP-M71-01.
- No deletion of the position with the comment — the position follows the
  deadline of WP-M71-06, the comment stays.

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

- Files changed: the contract of the comment (`commentBodySchema`,
  `commentLocationSchema`, the field `location` of an entry of the history),
  the route of the two comment kinds, the service of the internal actions (the
  position and the comment in one transaction), the service of the locations
  (`writeCommentLocation`, `readCommentLocations`, `commentLocationId`), the
  detail answer of the ticket (the position of a comment rides with the
  comment), the comment area of the ticket view, the panel of the position (the
  attachment „Standort“), the texts of `ticket` (de/en) and the tests.
- Interfaces added: the field `location` of the comment body, the field
  `location` of an entry of the history in the detail answer, the event type
  `location_shared` of a comment.
- Verified: the commands of the acceptance — typecheck, lint (0 errors), the
  tests (the integration test of the comment with a position, the test of the
  attachment of the comment), the i18n check and the check of the work
  packages. The new tests fail before the change: the body of the comment knows
  no `location`, the service writes no position and the comment area offers no
  attachment.
- Deviation (the ten-file budget of the profile): the files `internal.ts` and
  `detail.ts` were added to the list of the files to write — the route of the
  comment takes the shared body and the detail answer carries the position of
  the comment. Nine source files are written, the tenth of the profile stays
  free.
- Files read beyond the list: the public read of the position
  (`apps/api/src/maps/tiles.ts`) — it answered the question whether the
  position of a comment reaches the customer through the map.
- Interpretation (§20.8): „the position of a comment is visible as long as the
  comment is visible“ reads as the **circle of recipients** and the **storage**:
  the position of a normal comment is the current position of the ticket for
  the visibility window of a position of a colleague (the reporter over the QR
  code included), the position of an internal comment is not the current
  position of the ticket at all — it rides with the comment and reaches the
  colleagues of the house only, and it is deleted with the deadline of
  WP-M71-06 while the comment stays.
- Deviation (the kind without a new column): the data model of §20.4 knows no
  column for the kind of the comment, and the profile had no room for a
  migration (the SQL file, the journal and the schema would have been three
  more files). The kind rides on the existing columns: the position of an
  internal comment gets no visibility of its own (`visible_until` is the moment
  of the comment) and the comment names its position (`locationId` in the
  payload) — the public read of the position therefore never sees the position
  of an internal comment, and the ticket view reads it with the comment.
- Open question: the protocol of the instance (ADR-0071) carries the share of
  the workflow as an entry; the comment with a position writes no protocol
  entry — the comment itself is the entry of the history. The file of the
  protocol (`locations/routes.ts`) was outside the budget of the profile.
- Follow-up WP: none — the phase 71 is closed with this package.
