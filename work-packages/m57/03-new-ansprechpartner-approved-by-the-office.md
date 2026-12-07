# WP-M57-03: the new Ansprechpartner — question, change request, approval and BMAcloud write

format: ctx-256k
status: done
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
- packages/shared/src/schemas/customer.ts
- apps/api/src/objects/contact-requests.ts
- apps/api/src/objects/__tests__/contact-requests.integration.spec.ts
- apps/api/src/integrations/bmacloud/contacts-sync.ts
- apps/api/src/customers/qr-registration.ts
- apps/api/src/index.ts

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

- Table `contact_change_requests` (migration 0090, `app_log_row_change` trigger): `pending` → `approved` | `rejected` | `superseded`.
- `POST /api/v1/public/m/:token/register` answers `{ status, ansprechpartner: 'match' | 'other' | 'none' }`, the same for a taken address and **without the name** of the stored person (ADR-0076 §3: an anonymous scan sees no stored contact). The ADR said „In BMAcloud ist <Name> eingetragen“; the UI says only that another Ansprechpartner is stored.
- `POST /api/v1/public/m/:token/contact-request` (rate-limited) stores a proposal once per person; `GET /api/v1/contact-requests` (`object.read`) lists open ones with the current contact; `POST …/:id/approve|reject` (`object.write`).
- Approval of a BMAcloud object: `PUT` of the slot first (failure → 502/409, request stays pending), request marked approved, Anlage pulled again in one transaction — BMAcloud's answer is kept. Independent of the switch `bma.contacts.push` (the approval is the explicit decision). Without BMAcloud the proposal becomes a staff contact.
- The pull closes proposals BMAcloud already holds (`supersedeContactRequests` in `contacts-sync.ts`).
- The test found and fixed: the re-pull closed the request as superseded before it was marked approved.
- Not verified against the real BMAcloud (no API key in the development container); the round trip runs against a fake client.
- Follow-up WP: WP-M57-03b (the web part).
