# WP-M48-05: a mail goes to a confirmed address only

format: ctx-256k
status: done
depends-on: WP-M48-04
phase: 48
milestone: m48
context-budget: 40k tokens
spec: specs/10-notifications.md §11.4, §11.7
spec-lines: 40
changed-lines: 200

files-read:

- apps/api/src/notifications/channels/index.ts
- apps/api/src/notifications/outbox.ts
- apps/api/src/notifications/receivers.ts

files-write:

- apps/api/src/notifications/channels/index.ts
- apps/api/src/notifications/outbox.ts
- apps/api/src/notifications/receivers.ts
- specs/10-notifications.md
- docs/DECISIONS/0073-a-mail-goes-to-a-confirmed-address-only.md
- apps/api/src/notifications/__tests__/outbox.unit.spec.ts
- apps/api/src/notifications/__tests__/receivers.unit.spec.ts
- apps/api/src/notifications/__tests__/phase41-exit.integration.spec.ts

interfaces:

- `hasConfirmedMailAddress(database)` (receivers)

## Task

The office: „weder ist bei mir E-Mail richtig eingerichtet noch habe ich den Kanal per
Code freigeschaltet — es kann nicht sein, dass ein Kanal benutzt wird, der noch nicht
vollständig eingerichtet ist.“ (ADR-0073)

1. The broadcast mail reads the confirmed e-mail accounts of active users, not the login
   addresses.
2. Without a confirmed address the broadcast writes no e-mail row.
3. The fallback of a user (receivers and readiness) never includes the mail.
4. Tests and spec follow the new rule.

## Non-goals

- No change of the personal channels, of ntfy or of web push.

## Acceptance

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run test:run
npm run wp:check
```

## Handoff

- Changed tests on purpose: the fallback test of WP-M41-02 asserted the mail fallback the
  office reported as a bug; the phase-41 exit test now confirms an address first.
- Verified: typecheck, lint, API tests (187 files) against a local PostgreSQL 16.
- Follow-up WP: none
