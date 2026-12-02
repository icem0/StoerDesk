# WP-M50-03: the report offers and saves the contact of the object

format: ctx-256k
status: done
depends-on: WP-M50-02
phase: 50
milestone: m50
context-budget: 100k tokens
spec: docs/DECISIONS/0073-the-contacts-of-an-object.md
spec-lines: 60
changed-lines: 650

files-read:

- PLAN.md §2, §3, §17
- apps/api/src/customers/registration.ts

files-write:

- packages/shared/src/schemas/ticket.ts
- packages/shared/src/schemas/contact.ts
- apps/api/src/tickets/report.ts
- apps/api/src/tickets/internal.ts
- apps/api/src/objects/contacts.ts
- apps/api/src/objects/**tests**/contacts.integration.spec.ts
- apps/web/src/features/tickets/contact-picker.tsx
- apps/web/src/features/tickets/report-form-page.tsx
- apps/web/src/features/tickets/internal-create-page.tsx
- apps/web/src/i18n/locales/de/ticket.json
- apps/web/src/i18n/locales/en/ticket.json

interfaces:

- report payloads (public and internal) carry `saveContact?: boolean`
- `GET /api/v1/object-contacts/by-qr/:token` (signed in: `object.read` or assigned customer)
- `GET /api/v1/object-contacts?objectId=`

## Task

ADR-0073 §2, §3: the public form (customer) and the internal form (staff)
offer the stored contacts of the object to an authorized user; a new contact
is saved with opt-in (customer) or directly (staff); the form offers sign-in and
registration as optional links (never forced).

## Non-goals

- Nothing outside ADR-0073 for this step.

## Acceptance

```bash
npm run check
```

## Handoff

- The office form keeps an external contact by default (checkbox on); the public
  form only with the opt-in of the reporter.
- An anonymous reporter sees a sign-in link instead of the stored contacts.
