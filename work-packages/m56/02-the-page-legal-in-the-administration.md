# WP-M56-02: the page „Rechtliches“ in the administration (UI)

format: ctx-256k
status: done
depends-on: WP-M56-01
phase: 56
milestone: m56
context-budget: 60k tokens
spec: docs/DECISIONS/0081-legal-notices-and-data-protection-of-the-instance.md
spec-lines: 90
changed-lines: 420

files-read:

- apps/web/src/admin/deadlines-page.tsx
- apps/web/src/components/setup-warning-band.tsx

files-write:

- apps/web/src/admin/legal-page.tsx
- apps/web/src/routes/index.tsx
- apps/web/src/settings/settings-page.tsx
- apps/web/src/components/page-help-map.ts
- apps/web/src/i18n/locales/de/settings.json
- apps/web/src/i18n/locales/en/settings.json
- apps/web/src/i18n/locales/de/help.json
- apps/web/src/i18n/locales/en/help.json

interfaces:

- page `/admin/legal`, menu entry „Rechtliches“ (`settings.read`)

## Task

ADR-0081 §1, §4, §7: the form for the provider, the controller and the data protection officer, the free text per language, a preview of both generated texts, the setup-warning band for missing fields, and the warning when the ntfy host is `ntfy.sh`.

## Non-goals

- No change of the API (WP-M56-01).

## Acceptance

```bash
npm run check
```

## Handoff

- Page `/admin/legal` (menu entry „Rechtliches“, `settings.read`): form, preview of both generated pages, incomplete-data and `ntfy.sh` warnings inline on the page (no shell-wide band).
