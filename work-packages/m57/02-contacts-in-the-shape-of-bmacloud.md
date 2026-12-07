# WP-M57-02: contacts in the shape of BMAcloud (first and last name)

format: ctx-256k
status: done
depends-on: WP-M57-01
phase: 57
milestone: m57
context-budget: 80k tokens
spec: docs/DECISIONS/0082-registration-from-the-report-and-the-bma-contact.md
spec-lines: 60
changed-lines: 600

files-read:

- apps/api/src/objects/contacts.ts
- apps/api/src/integrations/bmacloud/contacts-sync.ts

files-write:

- apps/api/src/db/migrations/0089_contact_given_family_name.sql
- apps/api/src/db/migrations/meta/_journal.json
- apps/api/src/db/schema.ts
- packages/shared/src/schemas/contact.ts
- packages/shared/src/schemas/ticket.ts
- apps/api/src/objects/contacts.ts
- apps/api/src/integrations/bmacloud/contacts-sync.ts
- apps/api/src/tickets/report.ts
- packages/shared/src/__tests__/contact-match.test.ts

interfaces:

- `object_contacts.given_name`, `family_name`
- `matchContact(a, b)` (e-mail, phone, normalised name)

## Task

ADR-0082 §3, §4: a contact has first and last name; the migration splits the existing `name` at the last space; the pull fills both from `ansprechpVN/NN` and `ansprechpAGVN/NN`; the push writes them back unsplit; the report form and the contact admin ask for both. A shared `matchContact` compares e-mail (case-insensitive), phone (digits only) and the normalised names.

## Non-goals

- No change request (WP-M57-03).

## Acceptance

```bash
npm run check
```

## Handoff

- Migration `0089_contact_given_family_name.sql`: `given_name`, `family_name` (NOT NULL, default `''`), existing names split at the last space.
- Shared: `contactNames(input)` (first/last win, a bare `name` is split), `splitFullName`, `normalisePhone`, `matchContact(a, b)` → `'email' | 'phone' | 'name' | null` (phone: trailing 8 digits, one ends with the other).
- `objectContactInputSchema` accepts `givenName`/`familyName` or a bare `name`; `objectContactSchema` answers both. The public report contact accepts `givenName`/`familyName` too.
- BMA pull stores `ansprechpVN/NN` and `ansprechpAGVN/NN` unsplit; the push writes first/last name as stored.
- Follow-up WP: WP-M57-02b (the web part).
