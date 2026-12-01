# WP-M49-02: the protocol records who did what (API)

format: ctx-256k
status: done
depends-on: WP-M49-01
phase: 49
milestone: m49
context-budget: 90k tokens
spec: specs/14-nfr.md §15.7
spec-lines: 40
changed-lines: 640

files-read:

- PLAN.md §3, §6, §17, §18
- docs/DECISIONS/0071-the-protocol-of-the-instance.md
- specs/14-nfr.md §15.7
- docs/DECISIONS/0052-the-task-and-the-protocol.md
- apps/api/src/auth/routes.ts
- apps/api/src/auth/sessionPlugin.ts
- apps/api/src/admin/roles.ts
- apps/api/src/jobs/privacy-retention.ts

files-write:

- apps/api/src/audit/recorder.ts
- apps/api/src/audit/routes.ts
- apps/api/src/index.ts
- apps/api/src/audit/__tests__/audit.integration.spec.ts

interfaces:

- `auditPlugin` — `preHandler` snapshot, `onSend` row
- `GET /api/v1/audit?source=&area=&userId=&from=&to=&q=&before=&limit=` → `{ entries, users, hasMore }`

## Task

The administration: „wann bekomme ich mein Log-System“ — the instance records
what the administration changes and who signs in, and shows it with the
histories it already keeps (ADR-0071).

1. `recorder.ts`: every writing request of `/api/v1` (except tickets, shifts,
   swaps, the public form and the own inbox) writes one row — actor, IP,
   route, target, status, outcome and the fields before and after, read with
   `GET` as the user; secrets read `***`; sign-ins store no field. The row is
   written in `onSend`; a failing write is logged with its code only. The
   snapshot read passes the global rate limit by a token of the process.
2. `routes.ts`: `GET /api/v1/audit` unites `audit_events`, `ticket_events`,
   `oncall_events`, `ticket_purges`, `escalation_firings`, `bma_sync_runs`
   and `update_runs`, newest first, filtered and paged by time.
3. Integration test: a setting and a role with before/after, a failed and a
   successful sign-in with the address and without the password, search and
   paging, 403 without the right, the trigger.

## Non-goals

- No page (WP-M49-02).
- No change of the escalation timer (phase 45), of the ticket history or of
  the delivery protocol.

## Acceptance

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run test:run
npm run i18n:check
npm run wp:check
```

## Handoff

- Files changed: as listed; `audit.read` reaches the admin role on the next
  start through `seedRbac`.
- Verified: `npm run check:static`, `npm run test:run` against Postgres 16.
