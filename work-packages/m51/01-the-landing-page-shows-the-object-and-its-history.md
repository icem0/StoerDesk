# WP-M51-01: the landing page shows the object and its history

format: ctx-256k
status: done
depends-on: none
phase: 51
milestone: m51
context-budget: 90k tokens
spec: docs/DECISIONS/0076-the-contacts-of-an-object.md
spec-lines: 60
changed-lines: 500

files-read:

- PLAN.md §2, §3, §17
- docs/DECISIONS/0061-\*.md
- docs/DECISIONS/0062-\*.md
- apps/api/src/customers/public-routes.ts

files-write:

- packages/shared/src/schemas/ticket.ts
- apps/api/src/tickets/duplicates.ts
- apps/api/src/tickets/**tests**/duplicates.integration.spec.ts
- apps/web/src/features/tickets/qr-landing-page.tsx
- apps/web/src/features/tickets/qr-history-page.tsx
- apps/web/src/routes/index.tsx
- apps/web/src/i18n/locales/de/ticket.json
- apps/web/src/i18n/locales/en/ticket.json

interfaces:

- `GET /api/v1/public/tickets/history?qrToken=&page=` (public fields only, 20 per page)
- route `/m/<qr_token>/historie`

## Task

1. The landing page shows the public object data: number, name, street,
   postal code, city (ADR-0076 §4).
2. Button „Historie“ opens all tickets of the object, newest first, paged,
   with number, status, created and closed date — never description, contact
   or photos.
3. „Anmelden“ / „Registrieren“ are offered when portal and registration are
   on (ADR-0062); the scan stays usable without an account. 112 notice stays.

## Non-goals

- No contacts (WP-M51-02/03).

## Acceptance

```bash
npm run check
```

## Handoff

- Sign-in and registration are offered when `GET /api/v1/public/auth/registration`
  answers `available: true`; the report form already offered the registration (§19.6).
