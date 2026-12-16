# WP-M69-01: the readiness answers first

format: ctx-256k
status: done
depends-on: WP-M53-16
phase: 69
context-budget: 70k tokens
spec: specs/04-oncall.md §4a.4, §4a.11.1, §4a.11.6
spec-lines: 45
changed-lines: 520

files-read:

- PLAN.md §3, §16, §17
- specs/04-oncall.md §4a.4, §4a.8, §4a.11.1, §4a.11.6
- apps/web/src/features/oncall/my-shifts-page.tsx
- apps/web/src/features/oncall/offered-shifts-section.tsx
- apps/web/src/features/oncall/open-shifts-section.tsx
- apps/web/src/features/oncall/planning-section.tsx

files-write:

- apps/web/src/features/oncall/bounded-list.tsx
- apps/web/src/features/oncall/use-bounded-list.ts
- apps/web/src/features/oncall/my-shifts-page.tsx
- apps/web/src/features/oncall/offered-shifts-section.tsx
- apps/web/src/features/oncall/open-shifts-section.tsx
- apps/web/src/features/oncall/planning-section.tsx
- apps/web/src/features/oncall/__tests__/my-shifts-page.test.tsx
- apps/web/src/features/oncall/__tests__/planning-section.test.tsx
- apps/web/src/i18n/locales/de/oncall.json
- apps/web/src/i18n/locales/en/oncall.json

interfaces:

- the answer block „Warten auf deine Antwort“ keeps its place with an empty list
- „Meine Bereitschaftsschichten“ sits above the readiness calendar
- `BoundedList`, `useBoundedList`, `ShowMoreButton`
- „Schicht hinzufügen“ in the weekly plan (`POST /api/v1/oncall/shifts`)

## Task

The office: „Ich finde keinen Knopf, um eine angebotene Schicht anzunehmen. Und
unter Bereitschaft sollen sich zwei Schichten auch überlappen dürfen. Die Listen
sollen nicht ewig lang werden, sonst muss ich bis zur Planung ewig scrollen.“

1. The answer block stands first and never disappears: it keeps its place with
   „Zurzeit wartet keine Schicht auf deine Antwort.“, so the user always knows
   where an offer or a confirmation would appear. The offers sit inside the same
   block.
2. „Meine Bereitschaftsschichten“ moves above the readiness calendar; the own
   upcoming shifts carry „Bestätigen“ and „Ablehnen“ directly.
3. Every long list is bounded — the answer block, the offers, the upcoming shifts,
   the past and the open shifts show a few rows and open the rest with
   „Weitere N anzeigen“ / „Weniger anzeigen“. The table of the weekly plan scrolls
   inside a bounded frame with a sticky head.
4. The weekly plan adds „Schicht hinzufügen“: start and end in `Europe/Berlin`
   create a shift by hand through `POST /api/v1/oncall/shifts`, so a second
   technician of the same hours (an overlapping duty of the same pool,
   §4a.11.6) can be planned. The server numbers the parallel slot; the
   assignment follows in the table.

## Non-goals

- No change of the server guards, the states or the claim rule.
- No new notification and no change of the ticket coupling.
- No removal of the double-booking hint: an overlap stays visible as a hint.

## Acceptance

```bash
npm run check
```

Expected result: all green; the new tests fail before the change and pass after
it.

## Handoff

- Files changed: see `files-write`.
- Interfaces added: the answer block with an empty list, the bounded lists and
  the create form of the weekly plan.
- Verified: `npm run check` (see the commit).
- Follow-up WP: none.
- Open question: none.
