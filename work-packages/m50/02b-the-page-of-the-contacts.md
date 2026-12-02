# WP-M50-02b: the page of the contacts (UI)

format: ctx-256k
status: planned
depends-on: WP-M50-02
phase: 50
milestone: m50
context-budget: 60k tokens
spec: docs/DECISIONS/0073-the-contacts-of-an-object.md
spec-lines: 60
changed-lines: 420

files-read:

- PLAN.md §3, §17
- apps/web/src/admin/deadlines-page.tsx

files-write:

- apps/web/src/admin/contacts-page.tsx
- apps/web/src/routes/index.tsx
- apps/web/src/settings/settings-page.tsx
- apps/web/src/components/page-help-map.ts
- apps/web/src/i18n/locales/de/settings.json
- apps/web/src/i18n/locales/en/settings.json
- apps/web/src/i18n/locales/de/common.json
- apps/web/src/i18n/locales/en/common.json
- apps/web/src/i18n/locales/de/help.json
- apps/web/src/i18n/locales/en/help.json

interfaces:

- page `/admin/contacts`, menu entry „Ansprechpartner“ under Objekte (`object.read`)

## Task

ADR-0073 §5: search, add, edit and delete the contacts of the objects; a change
needs `object.write`.

## Non-goals

- No change of the API (WP-M50-02).

## Acceptance

```bash
npm run check
```

## Handoff

- The delete asks once (`window.confirm`).
