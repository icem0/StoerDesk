# WP-M50-07: the year of the readiness is printed for the audit

format: ctx-256k
status: planned
depends-on: WP-M50-06
phase: 50
milestone: m50
context-budget: 80k tokens
spec: specs/04-oncall.md §4a.11.5
spec-lines: 60
changed-lines: 620

files-read:

- PLAN.md §3, §17, §18.3
- apps/api/src/oncall/events.ts
- apps/api/src/update/installed-version.ts
- apps/web/src/features/oncall/my-shifts-page.tsx

files-write:

- apps/api/package.json
- package-lock.json
- apps/api/src/oncall/year-report.ts
- apps/api/src/oncall/routes.ts
- apps/web/src/features/oncall/year-report-button.tsx
- apps/web/src/features/oncall/my-shifts-page.tsx
- apps/web/src/i18n/locales/de/oncall.json
- apps/web/src/i18n/locales/en/oncall.json
- apps/api/src/oncall/__tests__/year-report.integration.spec.ts

interfaces:

- `GET /api/v1/oncall/report/:year.pdf` (`oncall.admin`)

## Task

1. The dependency `pdfkit`.
2. `renderYearReport`: the shifts of the year with history and comments, the
   head of every page with print date, version and page number.
3. The route.
4. The choice of the year and the download on `/oncall` for an admin.
5. Test: the PDF starts with `%PDF`, carries the version, 403 without the right.

## Non-goals

- No other export format.

## Acceptance

```bash
npm run check
```

## Handoff

- Follow-up WP: none
