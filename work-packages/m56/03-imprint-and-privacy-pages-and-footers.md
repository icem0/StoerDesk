# WP-M56-03: the public pages /impressum and /datenschutz, the footers and the mail footer

format: ctx-256k
status: planned
depends-on: WP-M56-01
phase: 56
milestone: m56
context-budget: 80k tokens
spec: docs/DECISIONS/0081-legal-notices-and-data-protection-of-the-instance.md
spec-lines: 90
changed-lines: 560

files-read:

- apps/web/src/routes/index.tsx
- apps/web/src/features/tickets/qr-landing-page.tsx
- apps/api/src/notifications/mail.ts

files-write:

- apps/web/src/features/legal/legal-page.tsx
- apps/web/src/features/legal/legal-footer.tsx
- apps/web/src/routes/index.tsx
- apps/web/src/features/tickets/qr-landing-page.tsx
- apps/web/src/features/tickets/report-form-page.tsx
- apps/web/src/features/customer/portal-auth-page.tsx
- apps/web/src/i18n/locales/de/common.json
- apps/web/src/i18n/locales/en/common.json
- apps/api/src/notifications/mail.ts

interfaces:

- routes `/impressum`, `/datenschutz` (public, outside the shell)
- `LegalFooter` on every page

## Task

ADR-0081 §2, §3: the two public pages with the „Stand“ date, the footer „Impressum · Datenschutz“ on every page (QR landing, report, history, status, login, registration, portal, shell, TV) and the business-letter footer of the mails of the instance. The 112 notice stays on the report pages.

## Non-goals

- No cookie banner (ADR-0081: not needed).

## Acceptance

```bash
npm run check
```

## Handoff

- Open.
