# ADR-0072: A stage is entered through its button — the condition of a stage rule is its display condition

- Status: accepted
- Date: 2026-12-01
- Stakeholders: office, administration
- Amends: ADR-0017, ADR-0023, ADR-0064 (decision 4)
- Supersedes: ADR-0070

## Context

A rule of a stage waited **for** its stage (§7.1, §7.3): it ran while the ticket
still stood in the state before the stage and fell silent the moment the stage
was reached. The office read the card of a stage as „the ticket is in this
stage“ and configured the rule „Prüfung“ with the condition „Status gleich In
Prüfung“ and a notification. The condition can never hold while the rule
waits, so the press of „Prüfung“ in the ticket view never notified anybody; the
same rule without a condition would have fired at the creation of the ticket,
before the press.

## Decision

1. **The press of a stage button is the trigger.** The workflow event of a
   stage (`reached_by`) enters the stage; right after the write the actions of
   the matching rules of the stage run — a status change, a notification, any
   action of the catalogue, several or none (`escalation/stage-entry.ts`). One
   firing per press and rule (`escalation_firings`, threshold = time of the
   event), so a second entry later runs the actions again.
2. **The condition of a stage rule is its display condition.** The button of a
   stage stands in the ticket view when the stage has no rule or one of its
   rules matches the ticket as it stands before the press; the server checks the
   press again and answers `409 stage_not_available` otherwise. The
   administration names the condition „Anzeigebedingung“. A timer leaf has no
   effect there: `expired` counts as met, `notExpired` as not met.
3. **Timers are rules without a stage.** The minute scan fires only the rules
   without a stage (waiting times, deadlines 80 %/100 %) and, at the creation of
   the ticket, the rules of the first stage — the arrival, it has no button.
4. **No migration.** Installed rules keep their rows. A stage rule that still
   carries a timer of the former semantics counts as an always met display
   condition; its actions now run on the press.

## Consequences

- The scan no longer writes `escalated` events for the rules of stages behind
  the first one; a press writes no `escalated` event — the workflow event of the
  press is the event of the firing.
- The ticket detail filters `availableStages` per ticket.
- A press over the assignment or the offer (`assigned`, `offered`) enters the
  stage of these events the same way.
