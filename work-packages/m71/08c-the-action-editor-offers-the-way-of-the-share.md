# WP-M71-08c: the action editor offers the way of the share

format: ctx-256k
status: done
depends-on: WP-M71-08
phase: 71
context-budget: 40k tokens
spec: specs/20-location-sharing.md §20.2
spec-lines: 30
changed-lines: 200

files-read:

- specs/20-location-sharing.md
- apps/web/src/admin/escalation-action-editor.tsx

files-write:

- apps/web/src/admin/escalation-action-editor.tsx
- apps/web/src/i18n/locales/de/settings.json
- apps/web/src/i18n/locales/en/settings.json
- apps/web/src/i18n/locales/de/help.json
- apps/web/src/i18n/locales/en/help.json
- apps/web/src/admin/**tests**/escalation-action-editor.test.tsx

interfaces:

- the select „Art der Freigabe“ (`escalation-location-mode`) of the action editor

## Task

The owner tested phase 71 and decided on 2026-12-17: „beim Kommentar will
ich keinen Standortverlauf für 30 Minuten teilen sondern nur den Standort als
statischen Wert“, „bei der Aktion soll man Standort teilen auswählen können,
aber das Ziel ist immer derjenige, der drauf drückt — die Auswahl eines Zieles
ist hier falsch und muss weg“, and „was aber fehlt, ist eine Auswahl:
Standortverlauf für vorgegebene Minuten oder Standort teilen (ohne Verlauf,
nur statisch)“.

1. The action „Standort teilen“ shows no target select any more.
2. The select „Art der Freigabe“ offers „Standort teilen (einmalig, ohne
   Verlauf)“ and „Standortverlauf für vorgegebene Minuten“; the minutes stand
   only for the history.
3. The help text of the header panel „Hilfe“ explains both ways.

## Non-goals

- No inline help text — the help stays in the header panel.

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

- The editor saves `mode` and `minutes` and never a `target`.
