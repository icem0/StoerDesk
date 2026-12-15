# WP-M60-05: the confirmation time of a channel account keeps its zone

format: ctx-256k
status: done
depends-on: WP-M24-02
phase: 60
milestone: m60
context-budget: 20k tokens
spec: specs/10-notifications.md
spec-lines: 30
changed-lines: 90

files-read:

- apps/api/src/db/schema.ts
- apps/api/src/db/migrations/0060_notification_account_target_and_verification.sql
- apps/api/src/notifications/confirmation.ts

files-write:

- apps/api/src/db/migrations/0094_verified_at_timestamptz.sql
- apps/api/src/db/migrations/meta/_journal.json
- apps/api/src/db/__tests__/timestamp-zones.integration.spec.ts

interfaces:

- migration `0094_verified_at_timestamptz`

## Task

Migration 0060 created `notification_accounts.verified_at` as `timestamp` without
a zone while `schema.ts` declares `timestamptz`. Proven before the change: a
process with `TZ=Europe/Berlin` wrote `2026-12-11T12:00:00Z` and read back
`2026-12-11T11:00:00Z`; with `TZ=UTC` (CI) the value came back right.

1. Migration 0094 turns the column into `timestamptz` with
   `USING verified_at AT TIME ZONE 'UTC'`: the API wrote every value as a UTC
   instant, so the stored wall-clock time is UTC.
2. A guard test compares every timestamp column of the migrated database with the
   zone the schema declares; it was red before the migration and is green after.

## Non-goals

- No other column drifts (the guard found only this one).

## Acceptance

```bash
npm run check
```

## Handoff

- none
