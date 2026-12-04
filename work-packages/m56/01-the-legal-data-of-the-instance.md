# WP-M56-01: the legal data of the instance (contract, API)

format: ctx-256k
status: done
depends-on: none
phase: 56
milestone: m56
context-budget: 70k tokens
spec: docs/DECISIONS/0081-legal-notices-and-data-protection-of-the-instance.md
spec-lines: 90
changed-lines: 520

files-read:

- PLAN.md §3, §17
- apps/api/src/settings/branding.ts
- apps/api/src/index.ts

files-write:

- packages/shared/src/schemas/legal.ts
- packages/shared/src/schemas/index.ts
- apps/api/src/settings/legal.ts
- apps/api/src/settings/**tests**/legal.integration.spec.ts
- apps/api/src/index.ts
- packages/shared/src/legal-render.ts
- packages/shared/src/index.ts
- packages/shared/src/i18n/server.de.json
- packages/shared/src/i18n/server.en.json

interfaces:

- `GET/PUT /api/v1/admin/legal` (`settings.read` / `settings.write`)
- `GET /api/v1/public/legal` (rendered, public)
- `legalDataSchema`, `legalCompleteness(data)`

## Task

ADR-0081 §1, §2, §4: the provider, controller and data-protection fields in `settings` (`legal.*`), the completeness check (name, legal form, address, represented by, e-mail, phone, register court and number — VAT ID only when set), and the public read that renders the imprint and the privacy notice sections from the data and the live configuration (switched-on channels, retention months, the storage inventory).

## Non-goals

- No page (WP-M56-02, WP-M56-03).
- No lock of the registration (WP-M56-04).

## Acceptance

```bash
npm run check
```

## Handoff

- Open.

## Handoff

- Row `legal` in `settings`: `{ data, version, updatedAt }`; `readLegal`, `legalIsComplete(database)` (for WP-M56-04) and `readLegalLive` are exported from `apps/api/src/settings/legal.ts`.
- Renderer `renderImprint` / `renderPrivacy` in `packages/shared/src/legal-render.ts`; texts under `legal.*` in `server.{de,en}.json`. Nothing is hardcoded: all values, extra rows and a full override come from the data.
