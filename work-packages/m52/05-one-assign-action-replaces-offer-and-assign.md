# WP-M52-05: one action „Zuweisen“ replaces „Anbieten“ and „Zuweisen“ (api + web + shared)

format: ctx-256k
status: done
depends-on: WP-M52-04
phase: 52
milestone: m52
context-budget: 100k tokens
spec: specs/07-escalation.md §7.14
spec-lines: 60
changed-lines: 700

files-read:

- PLAN.md §3, §3.1, §17
- specs/07-escalation.md §7.5, §7.14
- packages/shared/src/schemas/escalation-config.ts
- apps/api/src/escalation/actions.ts
- apps/api/src/escalation/distribution.ts
- apps/api/src/escalation/config.ts
- apps/web/src/admin/escalation-action-editor.tsx

files-write:

- packages/shared/src/schemas/escalation-config.ts
- apps/api/src/escalation/actions.ts
- apps/api/src/escalation/distribution.ts
- apps/api/src/escalation/config.ts
- apps/api/src/db/migrations/0086_one_assign_action.sql
- apps/web/src/admin/escalation-action-editor.tsx
- apps/web/src/i18n/locales/de/settings.json
- apps/web/src/i18n/locales/en/settings.json

interfaces:

- action `assign` — `target` (one technician, a user group or a readiness pool); the `acceptance` field is removed, an assignment is always answered by the technician
- action `offer` — removed; stored `offer` actions become `assign` actions (migration `0086`)
- stage `assignment` („Zuweisen oder Anbieten“) — becomes „Zuweisen“ and names the event `assigned` only (default workflow and migration)
- `distributeTicket` / `assignTicketByEscalation` — one path

## Task

The office decided: offering and assigning is one action. It is decided by the
target — one technician or a group of technicians. The technician has to accept
in every case, because the accepted ticket names him as its technician.

1. The action editor offers one action „Zuweisen“ with a target (technician,
   user group, readiness pool) and no „Annahme erforderlich“ switch.
2. **A single technician** is asked directly. **A group or a pool** — all its
   technicians are asked at once, the first who accepts gets the ticket and is
   its technician; the others are told that it is taken. (Open question of the
   office: „the first member is asked, a refusal passes it on“ is the other
   variant; this WP implements the first one.)
3. The status after the action is the status of an assignment that waits for
   the answer; accepting sets the technician and the accepted status as today.
4. The default workflow loses the stage „Anbieten“; the stage „Zuweisen oder
   Anbieten“ becomes „Zuweisen“ with the event `assigned`. Migration `0086`
   converts stored `offer` actions to `assign` actions (same target), and the
   stage of an installation the same way.
5. Rules that read `offered` or the event `offered` in a condition keep working:
   the migration rewrites them to `assigned`.

## Non-goals

- No change of the manual assignment of the ticket view (dialog with the
  assignee) — it keeps its own route.
- No change of the technician's accept and decline.

## Acceptance

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run test:run
npm run i18n:check
npm run wp:check
```

Integration tests: a single technician is asked and accepts; a group is asked as
a whole and the first accepting technician gets the ticket; a second acceptance
is refused; a stored `offer` action is an `assign` action after the migration.

## Handoff

- Verified: `npm run check` and the full test run; shared schema reads a stored `offer` action and the flag `acceptance` as `assign`; migration `0086` converts the rows and renames the default stage only while it still carries the old names.
- Decision: the offer timeout (`offerEscalatedAt`) stays as the answer time of a pool with a covering shift; a group and a pool without a shift ask everybody without a timeout.
- Correction to the plan: the events `assigned` and `offered` both stay on the stage until WP-M52-06; the migration converts only the action types and the stage name.
- Not touched: the manual dialog of the ticket view (`/assign`, `/offer`).
