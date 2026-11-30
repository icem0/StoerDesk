# WP-M46-10: the timer of an action is its own clock

format: ctx-256k
status: planned
depends-on: WP-M46-09
phase: 46
milestone: m46
context-budget: 55k tokens
spec: specs/07-escalation.md §7.4, §7.5, §7.7, §7.11; ADR-0066 decision 7; ADR-0064
spec-lines: 140
changed-lines: 520

files-read:

- PLAN.md §3, §4.1, §6, §17
- docs/DECISIONS/0064-the-waiting-clock-of-an-escalation-rule-is-a-condition.md, 0066-every-message-has-a-user-as-its-recipient.md
- specs/07-escalation.md §7.4, §7.5, §7.7, §7.11
- apps/api/src/tickets/escalation.ts (`decisionFor`, `fireRules`, `evaluateEscalations`)
- apps/api/src/escalation/actions.ts (`dispatchEscalationActions`)
- packages/shared/src/schemas/escalation-config.ts (`evaluateEscalationCondition`, `escalationTimerThreshold`)
- apps/api/src/db/schema.ts (`escalationFirings`, `escalationActions`)

files-write:

- apps/api/src/db/schema.ts
- apps/api/src/db/migrations/0070_escalation_action_firings.sql (+ meta)
- apps/api/src/tickets/escalation.ts
- apps/api/src/escalation/actions.ts
- apps/web/src/admin/escalation-action-editor.tsx (help text only)
- apps/web/src/i18n/locales/de/settings.json and apps/web/src/i18n/locales/en/settings.json
- tests: `apps/api/src/tickets/__tests__/escalation-action-timer.integration.spec.ts`

interfaces:

- table `escalation_action_firings (ticket_id, action_key, fired_at)`, unique `(ticket_id, action_key)`
- an action with a `timer_expired` leaf in its own condition is **deferred**: the
  firing of its rule records it as pending, the per-minute scan dispatches it once
  its timer elapsed and its condition holds, at most once per ticket

## Task

1. **The bug.** Rule `new#1` with action 2 „notify pool, `high`, after 15 min
   since `received_at`“ never notifies: the first-stage rule fires once at the
   report, the action condition is evaluated with 0 elapsed minutes, the unique
   key `(ticket, rule, threshold)` blocks every later evaluation.
2. **The fix.** When a rule fires, actions without a timer run at once (as now);
   actions with a timer leaf are left for the scan. The scan of every minute
   evaluates the deferred actions of the fired rules of every open ticket, runs
   those whose condition holds and records them in `escalation_action_firings`.
   A ticket that left the stage of the rule (its `reachedBy` event exists) or
   reached a final status drops its deferred actions.
3. The editor's help text of the action condition says: „Eine Wartezeit an der
   Aktion startet mit dem Auslösen der Regel und wird jede Minute geprüft.“ (de/en).

## Non-goals

- No change of rule-level timers (ADR-0064).
- No change of the targets (WP-M46-09) or the delivery (WP-M46-11).

## Acceptance

```bash
npm run typecheck --workspaces --if-present
npm run lint
npm run test:run
npm run i18n:check
npm run wp:check
```

Integration test: a first-stage rule with an immediate and a 15-minute action
runs the first at the report and the second exactly once at minute 15; a ticket
moved to the next stage before minute 15 never runs the second.

## Handoff

- Files changed: see `files-write`
- Verified: —
- Follow-up WP: none
- Open question (if any): none
