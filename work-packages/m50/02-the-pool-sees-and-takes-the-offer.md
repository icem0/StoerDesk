# WP-M50-02: the pool sees and takes the offer (web)

format: ctx-256k
status: planned
depends-on: WP-M50-01
phase: 50
milestone: m50
context-budget: 80k tokens
spec: specs/04-oncall.md §4a.11.1
spec-lines: 60
changed-lines: 420

files-read:

- PLAN.md §3, §3.1, §17
- apps/web/src/features/oncall/shift-admin-actions.tsx
- apps/web/src/features/oncall/my-shifts-page.tsx
- apps/web/src/features/notifications/inbox-page.tsx

files-write:

- apps/web/src/features/oncall/shift-admin-actions.tsx
- apps/web/src/features/oncall/offered-shifts-section.tsx
- apps/web/src/features/oncall/my-shifts-page.tsx
- apps/web/src/features/notifications/inbox-page.tsx
- apps/web/src/admin/delivery-page.tsx
- apps/web/src/i18n/locales/de/oncall.json
- apps/web/src/i18n/locales/en/oncall.json
- apps/web/src/i18n/locales/de/common.json
- apps/web/src/i18n/locales/en/common.json
- apps/web/src/features/oncall/__tests__/offered-shifts-section.test.tsx

interfaces:

- button „Dem Pool anbieten“ in the dialog of a shift
- section „Angebotene Schichten“ with „Übernehmen“ on `/oncall`

## Task

1. The admin offers an unstaffed shift that has not started from its dialog.
2. The section lists `GET /api/v1/oncall/offers`; „Übernehmen“ claims, a
   taken offer reads „bereits vergeben“.
3. The inbox and the delivery protocol name the three new events.
4. Texts in `de` and `en`; tests of the section.

## Non-goals

- No change of the API.

## Acceptance

```bash
npm run check
```

## Handoff

- Follow-up WP: none
