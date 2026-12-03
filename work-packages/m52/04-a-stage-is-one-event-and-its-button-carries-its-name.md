# WP-M52-04: a stage reaches one event and its button carries the name of the stage (api + web + shared)

format: ctx-256k
status: planned
depends-on: WP-M52-03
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
- apps/api/src/db/migrations/0082_split_assignment_stage.sql
- apps/web/src/features/tickets/ticket-detail-page.tsx
- apps/web/src/admin/escalation-page.tsx
- apps/web/src/i18n/locales/de/settings.json
- apps/web/src/i18n/locales/en/settings.json

interfaces:

- `escalationStageConfigSchema.reachedBy` — at most one workflow event per stage
- `readReachableStages` — one entry per active stage, `event` instead of `events`
- ticket detail `availableStages[]` — `{ key, names, event }`; the button label is the stage name
- migration `0082` — splits the stage `assignment` („Zuweisen oder Anbieten“) into `assignment` (`assigned`) and `offer` (`offered`)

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
3. The default workflow splits the stage „Zuweisen oder Anbieten“ into
   „Zuweisen“ (`assigned`) and „Anbieten“ (`offered`). Its rules are copied to
   the new stage; the predecessor chain stays valid.
4. Migration `0082` does the same split on an installation: the stage with two
   events is split, its rules are copied, the references in `predecessor` point
   to the first part. Ticket events are not changed; the stage counts as reached
   by the event it has been reached by.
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

The migration test runs against a database that has the stage with two events
and checks the result of `0082` (a stage per event, the rules copied, the
predecessors valid).

## Handoff

- Open question: the migration of a live installation splits the stage
  automatically (this WP) or the office splits it in the editor after the new
  rule is live. The WP assumes the automatic split; the decision is open.
- Verified: nothing yet — the WP is planned, not started.
