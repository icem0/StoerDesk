# WP-M53-16: the column names the assignment

format: ctx-256k
status: done
depends-on: WP-M53-15
phase: 53
milestone: m53
context-budget: 20k tokens
spec: specs/04-oncall.md §4a.11.1
spec-lines: 10
changed-lines: 40

files-read:

- PLAN.md §3, §17
- apps/web/src/features/oncall/planning-section.tsx
- apps/web/src/features/oncall/shift-admin-actions.tsx

files-write:

- apps/web/src/i18n/locales/de/oncall.json
- apps/web/src/i18n/locales/en/oncall.json
- apps/web/src/features/oncall/__tests__/my-shifts-page.test.tsx
- apps/web/src/features/oncall/__tests__/shift-admin-actions.test.tsx

interfaces:

- labels „Zugewiesen an“, „Zuweisen an“, „Übergeben an“

## Task

The office: „im Wochenplan heißt die Spalte ‚Technik‘ — das ist die Zuweisung,
nicht zwangsläufig Technik.“ A shift is assigned to a person of any trade
(administration, security, electrics).

1. The column of the weekly plan and of the open shifts reads „Zugewiesen an“.
2. The shift dialog reads „Zugewiesen an“, the picker of the admin
   „Zuweisen an“ and the handover „Übergeben an“.
3. The hint of the plan and of a declined shift no longer say „Technik“.

## Non-goals

- No change of the API, the data model or the server texts.

## Acceptance

```bash
npm run check
```

## Handoff

- Follow-up WP: none
