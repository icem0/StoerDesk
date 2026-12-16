# WP-M69-03: add a shift by hand, overlaps allowed

format: ctx-256k
status: done
depends-on: WP-M53-09
phase: 69
milestone: m69
context-budget: 30k tokens
spec: specs/04-oncall.md §4a.5.1, §4a.11.6
spec-lines: 6
changed-lines: 350

files-read:

- apps/web/src/features/oncall/planning-section.tsx
- apps/api/src/oncall/service.ts

files-write:

- apps/web/src/features/oncall/add-shift-form.tsx
- apps/web/src/features/oncall/planning-section.tsx
- apps/web/src/features/oncall/__tests__/add-shift-form.test.tsx
- apps/web/src/features/oncall/__tests__/planning-section.test.tsx
- apps/web/src/i18n/locales/de/oncall.json
- apps/web/src/i18n/locales/en/oncall.json
- work-packages/m69/03-add-an-overlapping-shift.md

interfaces:

- `data-testid="planning-add-shift"`, `planning-add-shift-form`

## Task

Matthias wants to be in two shifts at the same time. The API allowed
overlapping and parallel shifts since WP-M53-09, but the interface could only
generate the plan: a second shift for the same hours or an extra evening had no
button.

1. The weekly plan offers „Schicht hinzufügen“: pool, start, end (Europe/Berlin),
   optionally a technician and „Gleich veröffentlichen“.
2. The overlap note of the plan names any overlapping shift of the same
   technician, also in the same pool, as a neutral note („Überschneidet sich
   mit einer Schicht in …“), never as a warning or refusal.

## Non-goals

- The generator of the continuous plan keeps skipping a slot that overlaps a
  shift of an earlier setting of the same pool; overlaps are added by hand.

## Acceptance

- `add-shift-form.test.tsx`: the form posts the Berlin times as UTC with the
  technician and `publish`; an end before the start sends nothing.

## Handoff

- Verified: web tests, typecheck, lint.
- Follow-up WP: none.
