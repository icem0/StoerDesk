# WP-M60-16: the escalation scan uses the shared pg-boss instance

format: ctx-256k
status: done
depends-on: WP-M60-07, WP-M45-04
phase: 60
milestone: m60
context-budget: 20k tokens
spec: PLAN.md
spec-lines: 10
changed-lines: 60

files-read:

- apps/api/src/jobs/boss.ts
- apps/api/src/index.ts

files-write:

- apps/api/src/jobs/escalation.ts
- work-packages/m60/07-shared-job-runtime.md
- work-packages/README.md

interfaces:

- `startTicketEscalation(connectionString, log?): Promise<PgBoss>` (unchanged)

## Task

WP-M60-07 left the minute escalation scan on its own pg-boss instance (default
pool of ten) with a fresh pool of ten per run, because phase 45 was still
changing it. Phase 45 is closed.

1. `startTicketEscalation` takes the instance and the pool from `jobRuntime`,
   like every other job; it no longer starts pg-boss itself.
2. A run no longer opens and closes its own pool.

## Non-goals

- No change to what the scan does, its queue name or its cron.

## Acceptance

```bash
npm run check
```

## Handoff

- No job starts its own pg-boss instance any more; only `jobs/boss.ts` creates one.
