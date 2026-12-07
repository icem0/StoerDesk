# WP-M56-04: the privacy version at registration, the contact retention and `409 legal_incomplete` (API)

format: ctx-256k
status: done
depends-on: WP-M56-01, WP-M51-03
phase: 56
milestone: m56
context-budget: 90k tokens
spec: docs/DECISIONS/0081-legal-notices-and-data-protection-of-the-instance.md
spec-lines: 90
changed-lines: 520

files-read:

- docs/DECISIONS/0014-privacy-retention-and-restore-drill.md
- apps/api/src/jobs/privacy-retention.ts
- apps/api/src/customers/registration.ts

files-write:

- apps/api/src/db/schema.ts
- apps/api/src/db/migrations/0091_privacy_notice_and_contact_use.sql
- apps/api/src/jobs/privacy-retention.ts
- apps/api/src/objects/contacts.ts
- apps/api/src/customers/registration.ts
- apps/api/src/customers/public-routes.ts
- apps/api/src/customers/qr-registration.ts
- apps/api/src/tickets/report.ts
- packages/shared/src/schemas/customer.ts
- packages/shared/src/schemas/ticket.ts

interfaces:

- columns `object_contacts.last_used_at`, `users.privacy_accepted_version`, `users.privacy_accepted_at`
- registration and „save contact" locked while the legal data is incomplete

## Task

ADR-0081 §4–§6, API side: the registration bodies require `privacyAccepted: true` and store `users.privacy_accepted_version/at`; `object_contacts.last_used_at` is set when a report names or uses a contact; the retention job deletes `source = 'report'` contacts unused for the configured contact months (`contactsDeleted`). Registration (both routes) answers `409 legal_incomplete` while the legal data is incomplete, `available` is false then, and a report ignores `saveContact`/`register` — the fault report itself stays open.

## Non-goals

- No terms of use (open question 5 of ADR-0081).
- No web changes — WP-M56-04b.

## Acceptance

```bash
npm run check
```

## Handoff

- Follow-up WP: WP-M56-04b (privacy checkbox, Art. 14 text, photo warning, gating in the web forms).
