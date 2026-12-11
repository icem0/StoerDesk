# WP-M60-03: `env:create` generates the key of the captcha

format: ctx-256k
status: done
depends-on: WP-M2-07b
phase: 60
milestone: m60
context-budget: 10k tokens
spec: specs/06-report-form.md
spec-lines: 20
changed-lines: 15

files-read:

- apps/api/src/tickets/report.ts

files-write:

- scripts/create-env.mjs
- .env.example

interfaces:

- `ALTCHA_SECRET` in a new `.env`

## Task

`npm run env:create` generated every secret but the HMAC key of the captcha.
Without it a report the throttle considers suspicious is only flagged as spam
instead of asking for a proof of work (`tickets/report.ts`).

1. `create-env.mjs` generates `ALTCHA_SECRET` (32 random bytes, base64url).
2. `.env.example` names the command an existing installation uses to add one.

## Non-goals

- An existing `.env` is never touched; no derived default in the API.

## Acceptance

```bash
npm run check
```

## Handoff

- An existing installation sets `ALTCHA_SECRET` by hand (command in `.env.example`).
