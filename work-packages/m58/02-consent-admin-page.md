# WP-M58-02: the page „Cookies & Einwilligung“ in the administration (UI)

format: ctx-256k
status: open
depends-on: WP-M58-01
phase: 58
milestone: m58
context-budget: 60k tokens
spec: docs/DECISIONS/0083-consent-banner-and-service-register.md
spec-lines: 70
changed-lines: 420

files-read:

- PLAN.md §3, §14, §17
- apps/web/src/admin/legal-page.tsx

files-write:

- apps/web/src/admin/consent-page.tsx
- apps/web/src/admin/**tests**/consent-page.test.tsx
- apps/web/src/routes/index.tsx
- apps/web/src/i18n/locales/de/admin.json
- apps/web/src/i18n/locales/en/admin.json

interfaces:

- route `/admin/consent` (`settings.read`)

## Task

ADR-0083 §1: the form for the service register — add, edit, remove, enable, category, texts per language, `scriptUrl`, third-country flag, renewal months, force-banner switch — with presets (statistics tool, map, video, chat) the operator edits, and a preview of the banner text.

## Non-goals

- The banner itself (WP-M58-03).

## Acceptance

```bash
npm run check
```

## Handoff

- Open.
