# WP-M71-08: the presser shares his own position — a fixed point or a location history

format: ctx-256k
status: done
depends-on: WP-M71-07
phase: 71
context-budget: 80k tokens
spec: specs/20-location-sharing.md §20.2, §20.4, §20.5
spec-lines: 70
changed-lines: 700

files-read:

- PLAN.md §3, §6, §17
- specs/20-location-sharing.md
- docs/DECISIONS/0089-the-colleague-shares-his-position-only-when-he-agrees.md
- apps/api/src/locations/service.ts
- apps/api/src/escalation/actions.ts

files-write:

- packages/shared/src/schemas/escalation-config.ts
- packages/shared/src/schemas/location.ts
- apps/api/src/db/schema.ts
- apps/api/src/db/migrations/0107_location_share_mode.sql
- apps/api/src/db/migrations/meta/_journal.json
- apps/api/src/locations/service.ts
- apps/api/src/locations/routes.ts
- apps/api/src/escalation/actions.ts
- apps/api/src/escalation/config.ts
- packages/shared/src/**tests**/escalation-config.test.ts
- apps/api/src/locations/**tests**/request.service.integration.spec.ts
- apps/api/src/locations/**tests**/location.routes.integration.spec.ts

interfaces:

- the fields `mode` and `minutes` of the action `request_location` (no `target`)
- the columns `mode` and `minutes` of `location_requests`, `visible_until` nullable
- `POST /api/v1/tickets/:ticketNo/location/track` and `…/location/stop`
- the fields `mode`, `trail` and the nullable `visibleUntil` of the location answer

## Task

The owner tested phase 71 and decided on 2026-12-17: „beim Kommentar will
ich keinen Standortverlauf für 30 Minuten teilen sondern nur den Standort als
statischen Wert“, „bei der Aktion soll man Standort teilen auswählen können,
aber das Ziel ist immer derjenige, der drauf drückt — die Auswahl eines Zieles
ist hier falsch und muss weg“, and „was aber fehlt, ist eine Auswahl:
Standortverlauf für vorgegebene Minuten oder Standort teilen (ohne Verlauf,
nur statisch)“.

1. The action `request_location` names no target any more: `mode` (`static`
   by default, or `track`) and `minutes` (only for `track`). A stored target is
   ignored.
2. The dispatcher opens one request for the **presser** with the mode and the
   minutes of the action — no message, no task; the minute scan opens nothing
   (migration `0107`).
3. A fixed point has no end of its visibility; a location history ends after
   its minutes. The track route adds a point to the running history, the stop
   route ends it. The position of the ticket is the newest position of the
   workflow; after the end of a history no older fixed point comes back.

## Non-goals

- No background tracking — a PWA cannot report while the page is closed.
- No change of the comment — WP-M71-08b.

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

- The protocol names the start (share) and the end (stop) of a history, not every point.
- The request waits 15 minutes for the confirmation of the presser.
