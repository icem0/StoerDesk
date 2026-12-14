# WP-M60-14: the captcha speaks the protocol of `altcha-lib` 2

format: ctx-256k
status: done
depends-on: WP-M60-13, WP-M2-07d
phase: 60
milestone: m60
context-budget: 30k tokens
spec: specs/06-report-form.md
spec-lines: 20
changed-lines: 200

files-read:

- apps/api/src/tickets/report.ts

files-write:

- package-lock.json
- apps/api/package.json
- apps/web/package.json
- apps/api/src/tickets/altcha.ts
- apps/api/src/tickets/**tests**/altcha.spec.ts
- apps/api/src/tickets/**tests**/report.integration.spec.ts
- packages/shared/src/schemas/ticket.ts
- apps/web/src/features/tickets/report-form-helpers.ts
- apps/web/src/features/tickets/**tests**/report-form-page.test.tsx
- docs/repo-map/api-tickets.md

interfaces:

- `POST /api/v1/public/altcha/challenge` answers `{ parameters, signature }`
- `verification` of the public report is `{ challenge: { parameters, signature }, solution: { counter, derivedKey, time? } }`

## Task

WP-M60-12 kept `altcha-lib` on 1.x because version 2 changes the challenge and
the payload. The server and the widget of the form move together:

1. `altcha-lib` 2.10 in the API, the `altcha` widget 3.9 in the web app.
2. `createAltchaChallenge` issues a v2 challenge: `SHA-256`, cost 1, deterministic
   mode with a secret counter between 1 and `ALTCHA_MAX_NUMBER` (the difficulty
   stays what it was), the expiry signed in the parameters. The key signature
   secret is derived from `ALTCHA_SECRET` by HMAC, so no new setting.
3. `verifyAltchaPayload` checks signature, expiry and derived key with
   `verifySolution` and still never throws.
4. `altchaVerificationSchema` takes the v2 payload; its parameters are a loose
   object, because every parameter is signed and must reach the server unchanged.
5. The form hands the decoded payload of the widget to the schema unchanged.

## Non-goals

- No replay store: a solved payload stays usable until its expiry, as before.
- No other algorithm (PBKDF2, Argon2): one SHA-256 round per attempt keeps the
  cost on old phones what it was.

## Acceptance

```bash
npm run check
```

## Handoff

- A challenge issued by the old version before the update can no longer be
  answered; the form fetches a new one on the next `400 captcha_required`.
