# WP-M53-14: the offers sit with the own shifts

format: ctx-256k
status: done
depends-on: WP-M53-11b
phase: 53
milestone: m53
context-budget: 30k tokens
spec: specs/04-oncall.md §4a.11.1
spec-lines: 20
changed-lines: 20

files-read:

- PLAN.md §3, §17
- apps/web/src/features/oncall/my-shifts-page.tsx
- apps/web/src/features/oncall/offered-shifts-section.tsx

files-write:

- apps/web/src/features/oncall/my-shifts-page.tsx

interfaces:

- section „Angebotene Schichten“ with „Übernehmen“ under „Meine Bereitschaftsschichten“

## Task

The office: „ich finde nicht, wo ich eine angebotene Schicht übernehmen kann —
unter ‚Meine Bereitschaftsschichten‘ sollten die angebotenen stehen, mit Übernehmen.“

1. The section moves from the top of the readiness page below the calendar to
   the heading „Meine Bereitschaftsschichten“, before the own shifts.
2. It stays hidden without an offer.

## Non-goals

- No change of the API or of the claim.

## Acceptance

```bash
npm run check
```

## Handoff

- Follow-up WP: none
