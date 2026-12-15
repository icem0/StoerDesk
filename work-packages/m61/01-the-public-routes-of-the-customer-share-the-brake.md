# WP-M61-01: the public routes of the customer share the brake of the report path

format: ctx-256k
status: done
depends-on: WP-M2-07c
phase: 61
milestone: m61
context-budget: 70k tokens
spec: specs/19-customer-portal.md §19.3, §19.4, §19.12; PLAN.md §10
spec-lines: 60
changed-lines: 630

files-read:

- PLAN.md §3, §10, §17
- specs/19-customer-portal.md
- apps/api/src/tickets/spam.ts
- apps/api/src/tickets/report.ts
- apps/api/src/tickets/altcha.ts
- apps/api/src/customers/public-routes.ts
- apps/api/src/customers/registration.ts
- packages/shared/src/schemas/customer.ts
- packages/shared/src/schemas/ticket.ts
- apps/web/src/features/customer/portal-auth-page.tsx
- apps/web/src/features/tickets/report-form-page.tsx
- apps/api/src/db/schema.ts

files-write:

- apps/api/src/db/schema.ts
- apps/api/src/db/migrations/0094_public_attempt_dimensions.sql
- apps/api/src/db/migrations/meta/_journal.json
- apps/api/src/tickets/spam.ts
- apps/api/src/customers/public-routes.ts
- packages/shared/src/schemas/customer.ts
- apps/web/src/features/customer/portal-auth-page.tsx
- apps/web/src/i18n/locales/de/customer.json
- apps/web/src/i18n/locales/en/customer.json
- apps/api/src/customers/__tests__/registration.integration.spec.ts
- apps/api/src/tickets/__tests__/spam.integration.spec.ts
- packages/shared/src/__tests__/customer.test.ts

interfaces:

- `recordReportAttempt(database: Db, attempt: ReportAttempt): Promise<void>` with `ReportAttempt = { ip: string; qrToken?: string; account?: string }`
- `recentReportCount(database: Db, attempt: ReportAttempt, windowMs): Promise<number>` over the dimensions a route has
- `decideAttempt(database, env, attempt): Promise<'accepted' | 'honeypot' | 'captcha' | 'refused'>`
- `POST /api/v1/public/auth/register` and `POST /api/v1/public/auth/password-reset` answer `400 captcha_required`, `409 registration_suspicious`, `409 password_reset_suspicious`
- `POST /api/v1/public/altcha/challenge` — unchanged, reused by the portal

## Task

1. **Database.** `reportThrottle` in `apps/api/src/db/schema.ts` drops the
   `NOT NULL` of `qr_token` (a route of the customer has no QR token) and gains
   the nullable column `account` with the index
   `report_throttle_account_created_at_idx`. Migration
   `0094_public_attempt_dimensions.sql` says the same in the journal of
   `_journal.json` (idx 94). The column holds the SHA-256 hex of the
   normalised address, never the address.
2. **Service.** `spam.ts` widens `ReportAttempt` to the optional dimensions a
   route has and counts over the ones that are present. `recordReportAttempt`
   writes `null` for a dimension a route does not have.
3. **Route.** `public-routes.ts` adds `accountKey(email)` and `decideAttempt`:
   every attempt of the two write routes is recorded, a filled honeypot answers
   `202 { status: 'accepted' }` and writes nothing, a suspicious attempt without
   a verified Altcha payload answers `400 captcha_required` when
   `ALTCHA_SECRET` is configured and `409 registration_suspicious` /
   `409 password_reset_suspicious` when it is not. The schemas in
   `packages/shared/src/schemas/customer.ts` carry the honeypot `website` and
   the optional `verification` of `altchaVerificationSchema`.
4. **UI.** `portal-auth-page.tsx` sends the honeypot as an invisible input
   (no label, `tabIndex={-1}`) for the two write tabs, answers `captcha_required`
   by fetching `POST /v1/public/altcha/challenge` and showing the `altcha-widget`
   of the report form; the solved proof resends the attempt without a second
   click. The two locales get the texts of `auth.errors.captcha_required`,
   `auth.errors.registration_suspicious`,
   `auth.errors.password_reset_suspicious` and `auth.captcha.hint`.
5. **Tests.** `registration.integration.spec.ts` names the TEST-NET caller of
   every write attempt, asserts the hashed account in the throttle, the refusal
   of the fourth attempt of one account, the silent refusal of a filled honeypot
   on both routes and that nothing was written. `spam.integration.spec.ts`
   counts the account dimension over rotating IPs. `customer.test.ts` parses the
   honeypot and the proof of work envelope.

## Non-goals

- No change of the report path itself: `report.ts` keeps its dimensions and its
  `tickets.suspected_spam` decision.
- No new captcha system and no new route — the challenge route of WP-M2-07b is
  reused.
- No resource cap over pending customers (that is the other option of the
  finding, not this package).
- No change of the emergency notice (`PLAN.md` §2).

## Acceptance

```bash
npm run check:static
npm run i18n:check
npm run wp:check
cd apps/api && npx vitest run src/tickets/__tests__/spam.integration.spec.ts
cd apps/api && npx vitest run src/customers/__tests__/registration.integration.spec.ts
cd packages/shared && npx vitest run src/__tests__/customer.test.ts
```

Expected: static gates green; the three specs green where the database and the
browser are available — in the development container the customer registration
spec and the e2e of the portal stay **unverified** (the vitest worker crashes
with `SIGSEGV`, there is no browser), so CI has to report them green.

## Handoff

- Files changed: the nine source files above plus the three specs.
- Interfaces added: `decideAttempt`, the `account` dimension, the three answer
  codes of the portal.
- Verified: `npm run check:static` green (typecheck, i18n 2800/2800 keys, wp-check
  942 WPs, lint 0 errors), `packages/shared` customer contract 11/11 green,
  `spam.integration.spec.ts` 5/5 green against a throwaway database.
- Unverified: `registration.integration.spec.ts` (worker SIGSEGV in this
  container), the Playwright e2e of the portal, the Docker smoke test.
- Remark: the second fix option of the finding, a hard cap of pending, unconfirmed customers
  over a rolling window next to `createPendingCustomer`, was not part of this package. It stays
  recorded as an open option in `.security/findings.md` (SEC-025): the brake of this package
  counts the attempts per caller and per account, it does not cap how many accounts an
  installation holds.
- Open question: none.
