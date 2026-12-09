# WP-M58-01: the service register, the public consent read and the cookie section of the notice (contract, API)

format: ctx-256k
status: done
depends-on: none
phase: 58
milestone: m58
context-budget: 80k tokens
spec: docs/DECISIONS/0083-consent-banner-and-service-register.md
spec-lines: 70
changed-lines: 560

files-read:

- PLAN.md §3, §17
- apps/api/src/settings/legal.ts
- packages/shared/src/schemas/legal.ts
- packages/shared/src/legal-render.ts

files-write:

- packages/shared/src/schemas/consent.ts
- packages/shared/src/schemas/index.ts
- packages/shared/src/legal-render.ts
- packages/shared/src/i18n/server.de.json
- packages/shared/src/i18n/server.en.json
- packages/shared/src/**tests**/consent.test.ts
- apps/api/src/settings/consent.ts
- apps/api/src/settings/legal.ts
- apps/api/src/settings/**tests**/consent.integration.spec.ts
- apps/api/src/index.ts

interfaces:

- `GET/PUT /api/v1/admin/consent` (`settings.read` / `settings.write`)
- `GET /api/v1/public/consent?lang=` (banner data, public)
- `consentRegisterSchema`, `consentBannerRequired(register)`

## Task

ADR-0083 §1, §2, §6: the register in the `settings` row `consent` (version, updatedAt), the rule that a non-necessary enabled service needs the banner (`400` otherwise), only https `scriptUrl`s, the public read for the banner (necessary inventory + enabled services, texts of the language, version, `renewalMonths`) and the generated cookie section of the privacy notice listing the enabled services.

## Non-goals

- No page, no banner (WP-M58-02, WP-M58-03).
- No proof log (WP-M58-04).

## Acceptance

```bash
npm run check
```

## Handoff

- Row `consent` in `settings`: `{ data, version, updatedAt }`; `readConsent` in `apps/api/src/settings/consent.ts`. Every save raises `version`, which WP-M58-03 uses to ask visitors again.
- `renderConsentPublic` (shared) builds the banner data; `LegalLive.consentServices` feeds the cookie section of the privacy notice, which drops the „no banner“ claim once a service is enabled.
- The banner cannot be switched off while a service is enabled: `consentBannerRequired` derives it (ADR-0083 §2 corrected).
- `npm run check`: all gates green except `app-version.test.ts`, which fails on a checkout without git tags (also on the untouched base); unverified here.
