# ADR-0066: A pool target reaches every member of the pool

- Status: accepted
- Date: 2026-11-30
- Stakeholders: office, admin
- Amends: ADR-0030 decision 3 (a `notify` action with a readiness pool as its
  target reached only the technicians with a shift at that moment).

## Context

An office configured a readiness pool for its user group „Verwaltung“ and a
`notify` action with that pool as its target on the stage „Neu“. Nothing
arrived — no push, and no entry under `/notifications`. The pool had no staffed
shift at the moment of the firing, so ADR-0030 decision 3 reduced the
recipients to nobody, and the action skipped silently.

The office answered plainly: the target of an action names **who** is
reached — the members of the pool. Whether somebody has a shift is a question
of the logic of the rule, and the escalation already offers it: the condition
field `shift` (ADR-0030 decision 1) on the rule or on the action. A filter
hidden in the target resolution is a second, invisible condition the
administration cannot see or change.

The same firing showed a second gap: a recipient without a confirmed channel of
their own contributed nothing, and so had no task in the inbox either. The
readiness and the assignment already fall back to the chain of the
installation (§11.7); the escalation did not.

## Decision

1. **A `notify` action with a readiness pool as its target reaches every member
   of the pool** — the members of its user group, without a group every active
   holder of the `oncall` role (`resolvePoolMemberIds`, the rule of
   `GET /api/v1/oncall/pools/:id/members`). The shift is not consulted.
2. **The shift is a condition only.** A rule or an action that shall reach the
   pool only while it is staffed carries `{ field: 'shift', operator: 'eq',
   value: <pool> }` in its condition.
3. **A recipient without a confirmed channel is notified over the chain of the
   installation** (§11.7), like the readiness and the assignment.
4. **Every recipient gets the task in the inbox** (§11.18), also when no channel
   carries the message at all: `/notifications` never loses an escalation.

## Consequences

- An installation that relied on decision 3 of ADR-0030 adds the condition
  `shift eq <pool>` to the action to keep reaching the pool only while it is
  staffed; the whole pool is then notified, not only the technician on duty.
- The `offer` action keeps its meaning (§7.14): it names the on-call person of
  the pool in `offered_to_user_id`.
