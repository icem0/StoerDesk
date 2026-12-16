# WP-M69-02: „Meine Schichten“ first, with the answer in the row

format: ctx-256k
status: done
depends-on: WP-M69-01
phase: 69
milestone: m69
context-budget: 60k tokens
spec: specs/04-oncall.md §4a.5.1
spec-lines: 20
changed-lines: 700

files-read:

- apps/web/src/features/oncall/my-shifts-page.tsx
- apps/web/src/features/oncall/offered-shifts-section.tsx

files-write:

- apps/web/src/features/oncall/my-shifts-page.tsx
- apps/web/src/features/oncall/oncall-inbox.tsx
- apps/web/src/features/oncall/use-oncall-inbox.ts
- apps/web/src/features/oncall/offered-shifts-section.tsx (removed)
- apps/web/src/features/oncall/__tests__/offered-shifts-section.test.tsx (removed)
- apps/web/src/features/oncall/open-shifts-section.tsx
- apps/web/src/features/oncall/reminder-section.tsx
- apps/web/src/features/oncall/__tests__/my-shifts-page.test.tsx
- apps/web/src/components/Shell.tsx
- apps/web/src/i18n/locales/de/oncall.json
- apps/web/src/i18n/locales/en/oncall.json
- work-packages/m69/02-my-shifts-first.md

interfaces:

- `data-testid="my-shifts"`, `my-shifts-todo`, `my-shifts-nothing-todo`, `my-shifts-past`, `my-shifts-reminder`
- `data-testid="inbox-offer"`, `inbox-swap`

## Task

1. „Meine Schichten“ is the first section of `/oncall`. It opens with „Zu
   erledigen“ and its count: own shifts to confirm or decline, offers of the
   pool and swaps of colleagues, each with its button in the row.
2. The lists stay short: five upcoming shifts, the rest behind „Alle N
   anzeigen“; the past shifts (ten per step) and the reminder are folded; the
   open shifts of the admin show eight rows, the rest behind „Alle anzeigen“.
3. An own shift shows its open swap from the inbox, „Zurückziehen“ cancels it
   (the local state of the card was lost after a reload before).
4. Explanations stay in the „Hilfe“ panel.

## Non-goals

- No new notification; the existing ones lead to `/oncall` as before.

## Acceptance

- `my-shifts-page.test.tsx`: „Meine Schichten“ before the calendar, the swap of a
  colleague is taken with „Übernehmen“, five upcoming shifts and the rest
  behind „Alle 7 anzeigen“.

## Handoff

- Verified: web tests of the readiness and the shell, typecheck, lint.
- Follow-up WP: none.
