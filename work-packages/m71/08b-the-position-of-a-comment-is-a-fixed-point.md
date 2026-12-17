# WP-M71-08b: the position of a comment is a fixed point

format: ctx-256k
status: done
depends-on: WP-M71-08
phase: 71
context-budget: 50k tokens
spec: specs/20-location-sharing.md §20.7, §20.8, §20.9
spec-lines: 40
changed-lines: 250

files-read:

- specs/20-location-sharing.md
- apps/api/src/tickets/internal-actions.ts
- apps/api/src/maps/tiles.ts
- apps/api/src/tickets/object-ticket.ts

files-write:

- packages/shared/src/schemas/ticket.ts
- apps/api/src/tickets/internal-actions.ts
- apps/api/src/maps/tiles.ts
- apps/api/src/tickets/status.ts
- apps/api/src/tickets/object-ticket.ts
- apps/api/src/tickets/**tests**/comment-location.integration.spec.ts
- apps/api/src/tickets/**tests**/public-location.integration.spec.ts
- apps/api/src/maps/**tests**/public-tiles.integration.spec.ts

interfaces:

- the field `location` of a public comment of the object view
- the nullable `visibleUntil` and the field `capturedAt` of the public location
- `capabilityDeadline(visibleUntil)`

## Task

The owner tested phase 71 and decided on 2026-12-17: „beim Kommentar will
ich keinen Standortverlauf für 30 Minuten teilen sondern nur den Standort als
statischen Wert“, „bei der Aktion soll man Standort teilen auswählen können,
aber das Ziel ist immer derjenige, der drauf drückt — die Auswahl eines Zieles
ist hier falsch und muss weg“, and „was aber fehlt, ist eine Auswahl:
Standortverlauf für vorgegebene Minuten oder Standort teilen (ohne Verlauf,
nur statisch)“.

1. The position of a comment is a fixed point (`visible_until` empty): it
   rides with the comment and is no longer the position of the ticket for 30
   minutes; the comment writes no `location_shared` event.
2. The public view of the object carries the fixed position of a public
   comment; the internal comment keeps it in the house.
3. The public map: the capability of a fixed point lives one hour, every load
   of the page signs a fresh one.

## Non-goals

- No location history for a comment — the owner wants the static value only.

## Acceptance

Run and report the exact commands:

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run test:run
npm run i18n:check
npm run wp:check
```

Expected result: all green.

## Handoff

- Existing positions of comments become fixed points in migration `0107`.
