# WP-M52-06: a stage reaches one event and its button carries the name of the stage (api + web + shared)

format: ctx-256k
status: done
depends-on: WP-M52-05
phase: 52
milestone: m52
context-budget: 90k tokens
spec: specs/07-escalation.md §7.11
spec-lines: 40
changed-lines: 600

files-read:

- PLAN.md §3, §3.1, §17
- specs/07-escalation.md §7.11, §7.13
- packages/shared/src/schemas/escalation-config.ts
- apps/api/src/escalation/config.ts
- apps/api/src/escalation/stage-entry.ts
- apps/api/src/tickets/detail.ts
- apps/api/src/db/seed-escalation.ts
- apps/web/src/features/tickets/ticket-detail-page.tsx
- apps/web/src/admin/escalation-page.tsx

files-write:

- packages/shared/src/schemas/escalation-config.ts
- apps/api/src/escalation/config.ts
- apps/api/src/db/seed-escalation.ts
- apps/api/src/db/migrations/0086_one_event_per_stage.sql
- apps/web/src/features/tickets/ticket-detail-page.tsx
- apps/web/src/admin/escalation-page.tsx
- apps/web/src/i18n/locales/de/settings.json
- apps/web/src/i18n/locales/en/settings.json

interfaces:

- `escalationStageConfigSchema.reachedBy` — at most one workflow event per stage
- `readReachableStages` — one entry per active stage, `event` instead of `events`
- ticket detail `availableStages[]` — `{ key, names, event }`; the button label is the stage name
- migration `0086` — a stage that still names two events keeps its first event; the second event is dropped (after WP-M52-05 the stage „Zuweisen“ names `assigned` only)

## Task

The office's review of the ticket buttons. The buttons „Zuweisen“ and „Anbieten“
came from a fixed table of the web code (`ACTION_LABELS`), not from the
workflow, and one stage with two events became two buttons. Everything that
the button says must come from the workflow.

1. A stage reaches at most one workflow event. The schema and the editor offer
   one event per stage (a single choice); a stage with two events is refused.
2. The ticket view shows one button per reachable stage, labelled with the
   stage name. The table `ACTION_LABELS` and the second button of a stage are
   removed.
3. WP-M52-05 has merged „Anbieten“ and „Zuweisen“ into one action and one
   stage „Zuweisen“ (`assigned`), so no stage is split here. The default
   workflow already has one event per stage.
4. Migration `0086` brings an installation to the same state: a stage that
   still names two events keeps the first one. Ticket events are not changed;
   the stage counts as reached by the events it has been reached by.
5. Import and export keep working: a file with a two-event stage is refused
   with a clear message and nothing is written.

## Non-goals

- No change of the event names (`assigned`, `offered`) or of the ticket
  workflow itself.
- No automatic choice of the event by the server (the decision of the office
  is „Jede Stufe = ein Ereignis“).
- No change of the stage-entry engine (ADR-0073).

## Acceptance

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run test:run
npm run i18n:check
npm run wp:check
```

The migration test runs against a database that has a stage with two events and
checks the result of `0086` (one event per stage, nothing else changed).

## Handoff

- Verified: gates and the full test run; migration `0086` test, schema test for the two-event stage, ticket view test with one button per stage.
- Note: `reachedBy` stays a list with at most one entry in the stored row and the schema (`max(1)`); the API answers `event`. The administration page never edited the events of a stage, so no editor change was needed.
- Order: WP-M52-04 (one rule per stage) and WP-M52-05 (one assign action)
  come first; this WP removes what is left of the fixed button labels.
