# WP-M57-03: the new Ansprechpartner — question, change request, approval and BMAcloud write

format: ctx-256k
status: planned
depends-on: WP-M57-02
phase: 57
milestone: m57
context-budget: 100k tokens
spec: docs/DECISIONS/0082-registration-from-the-report-and-the-bma-contact.md
spec-lines: 60
changed-lines: 750

files-read:

- apps/api/src/integrations/bmacloud/contacts-sync.ts
- apps/api/src/integrations/bmacloud/client.ts

files-write:

- apps/api/src/db/migrations/0090_contact_change_requests.sql
- apps/api/src/db/migrations/meta/_journal.json
- apps/api/src/db/schema.ts
- packages/shared/src/schemas/contact.ts
- apps/api/src/objects/contact-requests.ts
- apps/api/src/objects/__tests__/contact-requests.integration.spec.ts
- apps/api/src/integrations/bmacloud/contacts-sync.ts
- apps/api/src/customers/qr-registration.ts

interfaces:

- `contact_change_requests` (pending/approved/rejected/superseded)
- `GET/POST /api/v1/contact-requests[/:id/approve|reject]` (`object.update`)

## Task

ADR-0082 §4–§6: the registration answers the match result; for an other stored Ansprechpartner the form asks „Sind Sie der neue Ansprechpartner?“ and „Ja“ creates a pending request (never a write). The contacts page lists open requests; approval writes the slot `ansprechp` into BMAcloud with `PUT /anlagen/{id}`, pulls the Anlage again and keeps what BMAcloud answers; rejection closes it. The pull closes a request whose data BMAcloud already holds as superseded. An integration test runs the round trip against a fake BMAcloud server.

## Non-goals

- No automatic write without the office.

## Acceptance

```bash
npm run check
```

## Handoff

- Follow-up WP: WP-M57-03b (the web part).
