# WP-M60-07: the scheduled jobs share one pg-boss instance and one pool

format: ctx-256k
status: done
depends-on: WP-M60-06
phase: 60
milestone: m60
context-budget: 40k tokens
spec: PLAN.md
spec-lines: 40
changed-lines: 260

files-read:

- apps/api/src/index.ts
- apps/api/src/jobs/escalation.ts

files-write:

- apps/api/src/jobs/boss.ts
- apps/api/src/jobs/__tests__/boss.integration.spec.ts
- apps/api/src/db/client.ts
- apps/api/src/jobs/qr-cleanup.ts
- apps/api/src/jobs/webhooks.ts
- apps/api/src/jobs/privacy-retention.ts
- apps/api/src/jobs/bma-sync.ts
- apps/api/src/notifications/outbox.ts

interfaces:

- `jobRuntime(connectionString): Promise<{ boss, database }>`
- `createDatabase(url?, max = 10)`

## Task

Every job started its own pg-boss instance (ten connections in its default pool)
and opened a new pool of ten for each run: six instances, their runs and the
request pool came close to the 100 connections of a default Postgres.

1. `jobs/boss.ts` keeps one started pg-boss instance (pool of 4) and one pool for
   the work of the jobs (4) per connection string; both close when the instance
   stops, and the next call starts a new one.
2. QR cleanup, webhook delivery, privacy retention, the BMAcloud sync and the
   notification outbox (drain, health check, wake) use it.
3. `createDatabase` takes the pool size; the request pool keeps ten.

## Non-goals

- `jobs/escalation.ts` keeps its own instance: the escalation timer (phase 45) is
  worked on elsewhere. It moves to the shared runtime in a follow-up once phase 45
  is closed.

## Acceptance

```bash
npm run check
```

## Handoff

- After phase 45: `startTicketEscalation` takes `jobRuntime` as well (two lines).
