# WP-M57-01: registration after the report with the object link

format: ctx-256k
status: done
depends-on: none
phase: 57
milestone: m57
context-budget: 90k tokens
spec: docs/DECISIONS/0082-registration-from-the-report-and-the-bma-contact.md
spec-lines: 60
changed-lines: 700

files-read:

- apps/api/src/tickets/report.ts
- apps/api/src/customers/public-routes.ts
- apps/web/src/features/tickets/report-form-page.tsx

files-write:

- packages/shared/src/schemas/customer.ts
- apps/api/src/customers/qr-registration.ts
- apps/api/src/customers/__tests__/qr-register-route.integration.spec.ts
- apps/web/src/features/tickets/__tests__/report-registration.test.tsx
- apps/api/src/index.ts
- apps/web/src/features/tickets/report-registration.tsx
- apps/web/src/features/tickets/report-form-page.tsx
- apps/web/src/features/tickets/qr-landing-page.tsx
- apps/web/src/features/customer/portal-auth-page.tsx
- apps/web/src/i18n/locales/de/ticket.json
- apps/web/src/i18n/locales/en/ticket.json

interfaces:

- `POST /api/v1/public/m/:token/register` (account with password, object link)
- `POST /api/v1/public/m/:token/link` (signed-in customer, object link)

## Task

ADR-0082 §1, §2: the box in the report form only marks the wish; after the report the confirmation shows the form (first name, last name, e-mail, phone, password, privacy notice) prefilled from the report. The server creates the pending account with the password and links it to the object of the QR token in one transaction, sends the confirmation mail, and answers the same for a taken address. „Registrieren“ and „Anmelden“ of the landing page carry the QR token (`/portal/auth?tab=…&qr=<token>`); after a sign-in the portal calls the link route. Fixes: a registration from the landing page creates no object link.

## Non-goals

- No matching against BMAcloud (WP-M57-03).
- No split of the contact name (WP-M57-02).

## Acceptance

```bash
npm run check
```

## Handoff

- `apps/api/src/customers/qr-registration.ts`: `POST /api/v1/public/m/:token/register` (pending account with the chosen password + object link in one transaction, confirmation mail), `GET /api/v1/public/auth/confirm/:token` (activates, redirects to `/portal/auth?tab=login&confirmed=1|0`), `POST /api/v1/public/m/:token/link` (signed-in customer).
- The report form no longer sends `register`; the box shows `ReportRegistration` on the confirmation, prefilled from the report (name split at the last space).
- Landing page „Anmelden“/„Registrieren“ carry `qr=<token>`; the portal sign-in links the object after login, the register tab shows the same form.
- A taken address links nothing (no proof of the address); the object is linked at the next sign-in from the QR code.
- The old in-report path of `report.ts` (`input.register`) stays for older clients.
