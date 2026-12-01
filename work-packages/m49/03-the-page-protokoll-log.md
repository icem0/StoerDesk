# WP-M49-03: the page „Protokoll (Log)“ (web)

format: ctx-256k
status: done
depends-on: WP-M49-02
phase: 49
milestone: m49
context-budget: 60k tokens
spec: specs/14-nfr.md §15.7
spec-lines: 40
changed-lines: 360

files-read:

- PLAN.md §3, §3.1, §17
- docs/DECISIONS/0070-the-protocol-of-the-instance.md
- apps/web/src/admin/delivery-page.tsx
- apps/web/src/settings/settings-page.tsx
- apps/web/src/routes/index.tsx

files-write:

- apps/web/src/admin/audit-page.tsx
- apps/web/src/routes/index.tsx
- apps/web/src/settings/settings-page.tsx
- apps/web/src/components/page-help-map.ts
- apps/web/src/i18n/locales/de/settings.json
- apps/web/src/i18n/locales/en/settings.json
- apps/web/src/i18n/locales/de/common.json
- apps/web/src/i18n/locales/en/common.json
- apps/web/src/i18n/locales/de/help.json
- apps/web/src/i18n/locales/en/help.json
- apps/web/src/admin/__tests__/audit-page.test.tsx
- apps/web/src/settings/__tests__/settings-page.test.tsx

interfaces:

- route `/admin/protocol` → `AuditPage`
- settings entry `auditLog` („Protokoll (Log)“), first in „Verwaltung“, with `audit.read`

## Task

1. `audit-page.tsx`: the list newest first — time, area, action, target,
   outcome, actor, IP, the number of changes; an entry opens the table of the
   fields with the value before and after, the details and the route. Filters
   source, user, from, to and search in the URL; „Ältere Einträge laden“
   pages with the cursor.
2. The route `/admin/protocol` and the ⓘ of the page.
3. The settings entry „Protokoll (Log)“ first in the administration, only
   with `audit.read`; the search finds it by „Log“.
4. Texts in `de` and `en`; the ticket events reuse `ticket:status.events`.
5. Tests: the list and the open entry, the filters reach the API, no request
   without the right; the settings entry with and without the right.

## Non-goals

- No export, no notification of a protocol row.

## Acceptance

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run test:run
npm run i18n:check
npm run wp:check
```

## Handoff

- Verified: `npm run check:static`, the web tests.
