# WP-M56-04: the notice at the point of collection and the retention of contacts

format: ctx-256k
status: planned
depends-on: WP-M56-01, WP-M51-03
phase: 56
milestone: m56
context-budget: 90k tokens
spec: docs/DECISIONS/0081-legal-notices-and-data-protection-of-the-instance.md
spec-lines: 90
changed-lines: 600

files-read:

- docs/DECISIONS/0014-privacy-retention-and-restore-drill.md
- apps/api/src/jobs/privacy-retention.ts
- apps/api/src/customers/registration.ts

files-write:

- apps/api/src/db/schema.ts
- apps/api/src/db/migrations/NNNN_privacy_notice_and_contact_use.sql (next free number)
- apps/api/src/db/migrations/meta/_journal.json
- apps/api/src/jobs/privacy-retention.ts
- apps/api/src/objects/contacts.ts
- apps/api/src/customers/registration.ts
- apps/web/src/features/customer/portal-auth-page.tsx
- apps/web/src/features/tickets/report-form-page.tsx
- apps/web/src/i18n/locales/de/ticket.json
- apps/web/src/i18n/locales/en/ticket.json

interfaces:

- columns `object_contacts.last_used_at`, `users.privacy_accepted_version`, `users.privacy_accepted_at`
- registration and „save contact" locked while the legal data is incomplete

## Task

ADR-0081 §4–§6: the registration shows the privacy link and stores the accepted notice version; the „save contact“ choice carries the Art. 14 confirmation; the report form warns not to photograph people; `last_used_at` is set when a contact is offered and used, and the retention job deletes report contacts unused for the configured months. The registration and the saving of contacts answer `409 legal_incomplete` while the data is incomplete — the fault report stays open.

## Non-goals

- No terms of use (open question 5 of ADR-0081).

## Acceptance

```bash
npm run check
```

## Handoff

- Open.
