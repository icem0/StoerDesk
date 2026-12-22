# WP-M60-19: the Dependabot updates of 22 December land together

format: ctx-256k
status: done
depends-on: WP-M60-18
phase: 60
milestone: m60
context-budget: 20k tokens
spec: AGENTS.md
spec-lines: 20
changed-lines: 40

files-read:

- apps/api/src/notifications/channels/**tests**/web-push.test.ts

files-write:

- package.json
- package-lock.json
- apps/api/package.json
- apps/api/src/notifications/channels/web-push.ts
- docs/DECISIONS/0010-web-push-over-the-web-push-library.md
- work-packages/README.md

interfaces:

- `sendWebPushNotification` keeps its signature

## Task

Nine Dependabot pull requests (#117 … #125) stood open. They land in one pull
request, one commit per update:

1. `argon2` 0.45.3, `tsx` 4.23.16, `eslint-plugin-react-refresh` 0.5.8,
   `globals` 17.15, `@fastify/swagger` 9.10, `@fastify/helmet` 13.2.1,
   `eslint` 10.17, `@types/node` 24.19.5: versions only.
2. `web-push` 4 is an ES module without a default export. The adapter used the
   default import, so #122 was red (the API did not start). It now imports
   `sendNotification` by name.

## Non-goals

- No change of the behaviour of the web-push channel.

## Acceptance

```bash
npm run check
npm run build
```

## Handoff

- Dependabot PRs #117 … #125 are closed by this package.
