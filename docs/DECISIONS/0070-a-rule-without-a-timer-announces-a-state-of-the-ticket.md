# ADR-0070: A rule without a timer announces a state of the ticket

- Status: superseded by ADR-0072 (a stage is entered through its button)
- Date: 2026-11-27
- Stakeholders: office, manager, admin
- Amends: ADR-0064 (decisions 3 and 4 — the reached gate of a stage rule), and
  with it ADR-0017 decision 2 (a stage is a milestone to be reached)
- Specification: `specs/07-escalation.md` §7.3, §7.11

> The number continues the series of the decisions of `main`: ADR-0065 …
> ADR-0068 landed there (the workflow as configuration, the past of the
> readiness, the pool target, the inbox). This branch numbers its decision
> 0070 so that the series has no double number.

## Context

The office wrote a rule of the stage „Prüfung" (review) with the condition
„the ticket has the status Prüfung" and the action „notify the readiness
pool", changed a ticket from „Neu" to „Prüfung" — and nothing happened. The
notification for the stage „Neu" was there, the one for „Prüfung" was not.

The cause was not a lost notification but a rule that could never fire. The
engine keeps two gates for the rules of a stage (§7.3, §7.11, ADR-0064):

1. the stage of the rule must not be **reached** yet — the stage „Prüfung" is
   reached by the workflow event `review_started`, and that event is written in
   the same transaction that sets the status „Prüfung";
2. the rule is due with the **start of the wait** of its stage.

The status „Prüfung" therefore exists in the world only after the stage
„Prüfung" was reached — the condition of the rule and the gate of the rule
exclude each other. Every rule of a stage whose condition names the status of
that stage is dead: the same for „Auftrag angelegt" with `WORK_ORDER_CREATED`,
for „Zuweisen" with `ASSIGNED`, for „Angenommen" with `ACCEPTED` and for
„Quittiert" with `ACKNOWLEDGED`.

The model had no way to say what the office meant: „when a ticket enters the
stage Prüfung, tell the pool". A rule *with* a timer is a watchdog — it says
„the milestone was missed" — and the reached gate is right for it. A rule
*without* a timer says nothing about a missed milestone; it says „this is the
state of a ticket". The gate took that rule with it.

The administration showed no sign of it: a rule that can never fire looks like
a rule that has not fired yet.

## Decision

1. **The reached gate belongs to the rules that wait.** A rule **with** an
   `expired` timer leaf — the watchdog — never fires again once the milestone
   of its stage was reached (§7.3): the ticket has left the waiting state.
2. **A rule without a timer announces a state of the ticket.** It is due from
   the start of its wait and fires as soon as its condition holds — also after
   the milestone of its stage was reached. The rule of the stage „Prüfung"
   with the condition „the status is Prüfung" fires exactly when the ticket
   enters Prüfung, and its notification names the stage „Prüfung" (§7.10 of
   the notification).
3. **The two shapes are what the administration shows.** A rule with a timer
   waits for a milestone; a rule without a timer announces a state. The help
   of the rule names both, so the office writes the shape it means.
4. **The rule still fires once.** The firing log of §7.7 is unchanged: one
   firing per ticket, rule and threshold. An announcement therefore reaches a
   ticket once — the first scan in which its condition holds.

## Alternatives

- **Keep the gate for every rule of a stage.** Rejected: the condition and the
  gate exclude each other, so the rule can never fire and the administration
  says nothing about it. The office loses the notification it configured.
- **Read the intent of the rule from its condition.** Rejected: the engine
  would have to guess whether a status condition means „the ticket waits in
  this state" or „the ticket entered this state" — a magic rule that two
  installations would read differently.
- **A new field `trigger` on the rule (`waiting` or `reached`).** Rejected
  for now: ADR-0064 decision 2 made a rule its stage, its condition and its
  actions, and the condition already carries the clock. The distinction of
  this decision — the timer or no timer — is visible without a new field.
  The redesign of the workflow (a rule with the trigger `timer` or `event`)
  may answer it with a real trigger.
- **Let the first stage carry the announcement.** Rejected: the notification
  names the stage of the rule, so a rule of the stage „Neu" would announce
  „Prüfung" under the name „Neu" — the office would read a wrong stage.

## Consequences

- The rule of a stage without a timer fires when its condition holds; the
  seeded rules all carry a timer, so an installed installation changes
  nothing (the migration `0069` keeps the clock of every seeded rule).
- A rule that is added to an installation fires for the tickets that are
  already in the announced state — once per ticket (§7.7).
- The help of the rule in the administration names the two shapes.
- The reached gate of ADR-0064 decision 3 and decision 4 is gone for the rules
  without a timer; the `stageReached` condition and the `escalated` payload
  keep their derivation (§7.11).
