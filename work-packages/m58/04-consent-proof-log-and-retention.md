# WP-M58-04: the anonymous proof of consent and its retention (API)

format: ctx-256k
status: open
depends-on: WP-M58-03
phase: 58
milestone: m58
context-budget: 60k tokens
spec: docs/DECISIONS/0084-consent-banner-and-service-register.md
spec-lines: 70
changed-lines: 380

files-read:

- apps/api/src/jobs/privacy-retention.ts
- apps/api/src/db/schema.ts

files-write:

- apps/api/src/db/schema.ts
- apps/api/src/db/migrations/
- apps/api/src/settings/consent.ts
- apps/api/src/jobs/privacy-retention.ts
- apps/api/src/settings/**tests**/consent.integration.spec.ts
- apps/web/src/features/consent/consent-store.ts

interfaces:

- `POST /api/v1/public/consent-events` (rate limited)
- table `consent_events`

## Task

ADR-0084 §5: record each choice (register version, choices, language, time) without IP address and user id, rate limited, deleted after 3 years by the `privacy-retention` job; the web store posts it after every choice.

## Non-goals

- No analysis of the log.

## Acceptance

```bash
npm run check
```

## Handoff

- Open.
