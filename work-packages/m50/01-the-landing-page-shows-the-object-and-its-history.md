# WP-M50-01: the landing page shows the object and its history

format: ctx-256k
status: planned
depends-on: none
phase: 50
milestone: m50
context-budget: 90k tokens
spec: docs/DECISIONS/0073-the-contacts-of-an-object.md
spec-lines: 60
changed-lines: 500

files-read:

- PLAN.md §2, §3, §17
- docs/DECISIONS/0061-\*.md
- docs/DECISIONS/0062-\*.md
- apps/api/src/customers/public-routes.ts

files-write:

- packages/shared/src/schemas/ticket.ts
- apps/api/src/tickets/public-routes.ts
- apps/web/src/features/tickets/qr-landing-page.tsx
- apps/web/src/features/tickets/qr-history-page.tsx
- apps/web/src/routes/index.tsx
- apps/web/src/i18n/locales/de/report.json
- apps/web/src/i18n/locales/en/report.json

interfaces:

- `GET /api/v1/public/objects/:qrToken/tickets?state=all` (public fields only)
- route `/m/<qr_token>/historie`

## Task

1. The landing page shows the public object data: number, name, street,
   postal code, city (ADR-0073 §4).
2. Button „Historie“ opens all tickets of the object, newest first, paged,
   with number, status, created and closed date — never description, contact
   or photos.
3. „Anmelden“ / „Registrieren“ are offered when portal and registration are
   on (ADR-0062); the scan stays usable without an account. 112 notice stays.

## Non-goals

- No contacts (WP-M50-02/03).

## Acceptance

```bash
npm run check
```

## Handoff

- Open.
