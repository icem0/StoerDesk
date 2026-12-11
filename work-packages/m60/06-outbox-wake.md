# WP-M60-06: a new outbox row is drained right away

format: ctx-256k
status: done
depends-on: WP-M60-01
phase: 60
milestone: m60
context-budget: 40k tokens
spec: specs/10-notifications.md
spec-lines: 60
changed-lines: 330

files-read:

- PLAN.md §11
- apps/api/src/notifications/outbox.ts
- apps/api/src/jobs/qr-cleanup.ts

files-write:

- apps/api/src/notifications/outbox-wake.ts
- apps/api/src/notifications/outbox.ts
- apps/api/src/db/migrations/0095_outbox_wake.sql
- apps/api/src/db/migrations/meta/_journal.json
- apps/api/src/notifications/__tests__/outbox-wake.integration.spec.ts

interfaces:

- trigger `outbox_notify_pending` → `pg_notify('outbox_pending', '')` once per insert statement
- `createOutboxWake(drain, log?, debounceMs?)`, `listenForOutboxRows(url, wake, log?)`

## Task

The drain of the outbox ran only on the pg-boss schedule `* * * * *`: an alarm
waited up to a minute before its first channel was tried.

1. Migration 0095: a statement trigger on `outbox` notifies `outbox_pending`.
2. The process that runs the jobs listens on that channel over its own
   connection; a wake drains over a pool of its own. Wakes within 200 ms are one
   drain, a wake during a drain starts exactly one more, a failed drain is logged
   and the next wake drains again. The listen (also after a reconnect) wakes once.
3. The schedule of one minute stays as the safety net; `claimOutboxRow` keeps two
   drains from sending a row twice.
4. The listener closes when pg-boss stops.

## Non-goals

- Escalation rows (phase 45) are not touched; they are drained like every row.
- No change of the retry and fallback rules of §11.7.

## Acceptance

```bash
npm run check
```

## Handoff

- The wake also covers the rows of the escalation actions without touching their code.
