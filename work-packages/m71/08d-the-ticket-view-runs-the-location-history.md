# WP-M71-08d: the ticket view runs the location history

format: ctx-256k
status: done
depends-on: WP-M71-08
phase: 71
context-budget: 70k tokens
spec: specs/20-location-sharing.md §20.6, §20.7, §20.8
spec-lines: 50
changed-lines: 600

files-read:

- specs/20-location-sharing.md
- apps/web/src/features/tickets/location-share-panel.tsx
- apps/web/src/features/tickets/ticket-detail-page.tsx
- apps/web/src/features/tickets/location-map.tsx

files-write:

- apps/web/src/features/tickets/location-share-panel.tsx
- apps/web/src/features/tickets/location-map.tsx
- apps/web/src/features/tickets/ticket-detail-page.tsx
- apps/web/src/features/tickets/ticket-detail-helpers.ts
- apps/web/src/features/tickets/status-page.tsx
- apps/web/src/features/tickets/object-ticket-page.tsx
- apps/web/src/i18n/locales/de/ticket.json
- apps/web/src/i18n/locales/en/ticket.json
- apps/web/src/features/tickets/**tests**/location-share-panel.test.tsx
- apps/web/src/features/tickets/**tests**/location-map.test.tsx
- apps/web/src/features/tickets/**tests**/comment-location.test.tsx

interfaces:

- `LocationTrackRunner`
- the prop `trail` of `LocationMap`

## Task

The owner tested phase 71 and decided on 2026-12-17: „beim Kommentar will
ich keinen Standortverlauf für 30 Minuten teilen sondern nur den Standort als
statischen Wert“, „bei der Aktion soll man Standort teilen auswählen können,
aber das Ziel ist immer derjenige, der drauf drückt — die Auswahl eines Zieles
ist hier falsch und muss weg“, and „was aber fehlt, ist eine Auswahl:
Standortverlauf für vorgegebene Minuten oder Standort teilen (ohne Verlauf,
nur statisch)“.

1. The panel of the presser is the confirmation — the way of the share, the
   circle of recipients, the deadline — with „Standort teilen“ and „Abbrechen“.
2. A running history of the own device sends a point every 30 seconds, sooner
   after 50 metres, while the view stays open; „Verlauf beenden“ ends it.
3. The readers see „Fester Standort von …“ or „Standortverlauf läuft bis …“,
   the map draws the trail, and the view reads the ticket every 30 seconds
   while a history runs.
4. The confirmation of a comment names the fixed point and no minutes; the
   public view links the position of a public comment.

## Non-goals

- No background tracking.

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

- A closed page or a locked phone sends no point until the page is open again.
