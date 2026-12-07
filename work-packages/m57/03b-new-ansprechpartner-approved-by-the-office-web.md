# WP-M57-03b: the new Ansprechpartner (web)

format: ctx-256k
status: done
depends-on: WP-M57-03
phase: 57
milestone: m57
context-budget: 100k tokens
spec: docs/DECISIONS/0082-registration-from-the-report-and-the-bma-contact.md
spec-lines: 60
changed-lines: 300

files-read:

- apps/api/src/integrations/bmacloud/contacts-sync.ts
- apps/api/src/integrations/bmacloud/client.ts

files-write:

- apps/web/src/features/tickets/report-registration.tsx
- apps/web/src/features/tickets/__tests__/report-registration.test.tsx
- apps/web/src/features/tickets/report-form-page.tsx
- apps/web/src/admin/contacts-page.tsx
- apps/web/src/i18n/locales/de/ticket.json
- apps/web/src/i18n/locales/en/ticket.json
- apps/web/src/i18n/locales/de/settings.json
- apps/web/src/i18n/locales/en/settings.json

interfaces:

- `contact_change_requests` (pending/approved/rejected/superseded)
- `GET/POST /api/v1/contact-requests[/:id/approve|reject]` (`object.update`)

## Task

ADR-0082 §4, §5: after the registration the form shows the stored Ansprechpartner and asks „Sind Sie der neue Ansprechpartner?“; the contacts page lists the open requests with „Freigeben“ and „Ablehnen“.

## Non-goals

- No change of the API.

## Acceptance

```bash
npm run check
```

## Handoff

- `ReportRegistration` asks for an optional phone (prefilled from the report) and, when the answer is `ansprechpartner: 'other'`, asks „Für dieses Objekt ist ein anderer Ansprechpartner eingetragen. Sind Sie der neue Ansprechpartner?“ — „Ja“ sends the proposal, „Nein“ hides the question. The stored person is never named.
- The contacts page shows „Vorgeschlagene Ansprechpartner“ above the list: proposal beside the stored contact, „Freigeben“/„Ablehnen“ with `object.write`; BMAcloud errors keep the proposal open.
