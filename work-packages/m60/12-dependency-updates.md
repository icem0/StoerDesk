# WP-M60-12: the open dependency updates land together

format: ctx-256k
status: done
depends-on: WP-M60-11
phase: 60
milestone: m60
context-budget: 30k tokens
spec: AGENTS.md
spec-lines: 20
changed-lines: 60

files-read:

- .github/dependabot.yml

files-write:

- package.json
- package-lock.json
- apps/api/package.json
- apps/web/package.json
- .github/workflows/check.yml
- .github/workflows/build.yml
- .github/dependabot.yml
- apps/api/src/oncall/swaps.ts
- apps/api/src/tickets/delete.ts
- README.md

interfaces:

- none (dependency versions only)

## Task

Twelve Dependabot pull requests stood open, most without a CI run, and each
touched the lock file, so they could not merge one after another. They land in
one commit, tested together:

1. `pg-boss` 12.41, `fastify` 5.12.9, `argon2` 0.45.2, `vitest` and
   `@vitest/coverage-v8` 5.1.2, `postgres` 4.3, `react-i18next` 18.0.3.
2. `eslint` and `@eslint/js` 10: the new `no-useless-assignment` of the
   recommended set found two dead initial values (`oncall/swaps.ts`,
   `tickets/delete.ts`); ESLint 10 needs Node.js 22.13, so `engines` and the
   README say so.
3. `actions/setup-node` v7, `docker/setup-buildx-action` v4,
   `docker/build-push-action` v7.
4. Dependabot no longer proposes a major of `@types/node`: the images run
   Node.js 22 and the types follow the runtime.

## Non-goals

- `altcha-lib` 2 changes the protocol of the captcha (challenge and payload
  shape) and needs the widget of the web app to match; it stays on 1.x.

## Acceptance

```bash
npm run check
```

## Handoff

- `altcha-lib` 2 together with the `altcha` widget is a package of its own.
