# WP-M71-07: the position as an attachment of a comment

format: ctx-256k
status: planned
depends-on: WP-M71-06
phase: 71
context-budget: 46k tokens
spec: specs/20-location-sharing.md §20.8
spec-lines: 35
changed-lines: 400

files-read:

- PLAN.md §3, §6, §17
- specs/20-location-sharing.md
- docs/DECISIONS/0089-the-colleague-shares-his-position-only-when-he-agrees.md
- docs/DECISIONS/0034-the-internal-comment-stays-in-the-house.md
- packages/shared/src/schemas/ticket.ts
- apps/api/src/tickets/internal-actions.ts
- apps/web/src/features/tickets/ticket-detail-page.tsx
- apps/web/src/features/tickets/location-share-panel.tsx

files-write:

- packages/shared/src/schemas/ticket.ts
- apps/api/src/tickets/internal-actions.ts
- apps/api/src/locations/service.ts
- apps/web/src/features/tickets/ticket-detail-page.tsx
- apps/web/src/features/tickets/location-share-panel.tsx
- apps/web/src/i18n/locales/de/ticket.json
- apps/web/src/i18n/locales/en/ticket.json
- apps/api/src/tickets/**tests**/comment-location.integration.spec.ts
- apps/web/src/features/tickets/**tests**/comment-location.test.tsx

interfaces:

- the field `location` of the comment body
- the event type `location_shared` of a comment

## Task

The comment of a ticket carries text, a photo or a position — one of them or
all three (§20.8).

1. **The contract** (`packages/shared/src/schemas/ticket.ts`): the body of a
   comment takes an optional `location` (the coordinates, the accuracy and the
   time the browser read the position) next to the text and the photos.
2. **The service** (`apps/api/src/tickets/internal-actions.ts`,
   `apps/api/src/locations/service.ts`): a comment with a position writes the
   position into `locations` (without a request — the colleague shares it
   without a workflow action) and the comment into the history. The switch
   „nur intern“ (ADR-0034) applies to **everything** the comment carries: the
   text, the photo and the position keep the kind of the comment — internal or
   normal. A normal comment with a position therefore reaches the reporter of
   the fault over the QR code, like the text of the comment does.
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

- Files changed: the contract of the comment, the service of the internal
  actions, the service of the locations, the comment area of the ticket view,
  the panel of the position, the texts of `ticket` (de/en), the tests.
- Interfaces added: the field `location` of the comment body.
- Verified: the commands of the acceptance.
- Follow-up WP: none — the phase 71 is closed with this package.
- Open question: none.
