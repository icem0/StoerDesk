# WP-M57-02b: contacts in the shape of BMAcloud (web)

format: ctx-256k
status: done
depends-on: WP-M57-02
phase: 57
milestone: m57
context-budget: 80k tokens
spec: docs/DECISIONS/0082-registration-from-the-report-and-the-bma-contact.md
spec-lines: 60
changed-lines: 300

files-read:

- apps/api/src/objects/contacts.ts
- apps/api/src/integrations/bmacloud/contacts-sync.ts

files-write:

- apps/web/src/features/tickets/report-form-page.tsx
- apps/web/src/admin/contacts-page.tsx
- apps/web/src/i18n/locales/de/ticket.json
- apps/web/src/i18n/locales/en/ticket.json
- apps/web/src/i18n/locales/de/settings.json
- apps/web/src/i18n/locales/en/settings.json

interfaces:

- `object_contacts.given_name`, `family_name`
- `matchContact(a, b)` (e-mail, phone, normalised name)

## Task

ADR-0082 §3: the report form, the contact picker and the contact administration ask for first and last name and show the derived full name.

## Non-goals

- No change of the API.

## Acceptance

```bash
npm run check
```

## Handoff

- The report form asks for first and last name (`contactGivenName`, `contactFamilyName`) and no longer sends `name`; a picked contact fills both.
- The contact administration edits first and last name; the list shows the derived name.
- The contact picker needed no change: it shows the derived `name`.
- `report-form-page.test.tsx`: the expected contact body follows the new shape (ADR-0082 §3).
