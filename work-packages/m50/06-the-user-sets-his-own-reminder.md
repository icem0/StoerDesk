# WP-M50-06: the user sets his own reminder

format: ctx-256k
status: done
depends-on: WP-M50-05
phase: 50
milestone: m50
context-budget: 80k tokens
spec: specs/04-oncall.md §4a.11.4
spec-lines: 60
changed-lines: 560

files-read:

- PLAN.md §3, §6, §17
- apps/api/src/oncall/coupling.ts
- apps/api/src/jobs/escalation.ts
- apps/web/src/features/oncall/my-shifts-page.tsx

files-write:

- apps/api/src/db/schema.ts
- apps/api/src/db/migrations/0075_oncall_personal_reminder.sql
- apps/api/src/db/migrations/meta/_journal.json
- apps/api/src/oncall/personal-reminder.ts
- apps/api/src/oncall/routes.ts
- apps/api/src/jobs/escalation.ts
- apps/web/src/features/oncall/reminder-section.tsx
- apps/web/src/features/oncall/my-shifts-page.tsx
- apps/web/src/i18n/locales/de/oncall.json
- apps/web/src/i18n/locales/en/oncall.json
- apps/api/src/oncall/__tests__/personal-reminder.integration.spec.ts
- apps/web/src/features/oncall/__tests__/reminder-section.test.tsx

interfaces:

- `GET/PUT /api/v1/oncall/reminder`, `sendPersonalShiftReminders(db, env, now)`

## Task

1. Migration `0075`: preferences and the sent marker.
2. The read, the write and the scan of §4a.11.4 with the priority mapping.
3. The routes; the escalation scan calls the scan.
4. The section „Meine Erinnerung“ on `/oncall`, mounted by
   `my-shifts-page.tsx`. The contract of the two routes lives in
   `personal-reminder.ts` (no shared schema), so the package stays inside ten
   source files.
5. Tests: inside the lead once, outside none, the priority reaches the row.

## Non-goals

- No reminder for another user.

## Acceptance

```bash
npm run check
```

## Handoff

- Follow-up WP: none
