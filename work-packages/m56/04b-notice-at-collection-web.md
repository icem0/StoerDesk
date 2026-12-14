# WP-M56-04b: the notice at the point of collection in the web forms

format: ctx-256k
status: done
depends-on: WP-M56-04
phase: 56
milestone: m56
context-budget: 70k tokens
spec: docs/DECISIONS/0081-legal-notices-and-data-protection-of-the-instance.md
spec-lines: 90
changed-lines: 380

files-read:

- apps/web/src/features/customer/portal-auth-page.tsx
- apps/web/src/features/tickets/report-form-page.tsx
- apps/web/src/features/tickets/report-registration.tsx

files-write:

- apps/web/src/features/customer/portal-auth-page.tsx
- apps/web/src/features/tickets/report-form-page.tsx
- apps/web/src/features/tickets/report-registration.tsx
- apps/web/src/i18n/locales/de/ticket.json
- apps/web/src/i18n/locales/en/ticket.json
- apps/web/src/i18n/locales/de/customer.json
- apps/web/src/i18n/locales/en/customer.json

interfaces:

- every registration body sends `privacyAccepted: true`; „save contact“ and registration are hidden while `/v1/public/legal` reports `complete: false`

## Task

The register tab and the report registration show a privacy checkbox with the link to `/datenschutz` and send `privacyAccepted: true`; the „save contact“ choice carries the Art. 14 confirmation (the reporter informs the named person); the report form warns not to photograph people; the forms handle `legal_incomplete`.

## Non-goals

- No terms of use.

## Acceptance

```bash
npm run check
```

## Handoff

- The photo warning and the Art. 14 sentence extend the existing `report.photos.hint` and `report.contact.save` texts (no new inline help element).
