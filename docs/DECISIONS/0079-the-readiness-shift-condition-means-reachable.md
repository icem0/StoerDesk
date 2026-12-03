# ADR-0079: The readiness shift condition means a reachable duty, and the readiness note

- Status: accepted, amends decision 1 and the alternative "only a CONFIRMED shift counts" of ADR-0030
- Date: 2026-12-03
- Stakeholders: office, administration of the readiness

## Context

The condition „Bereitschafts-Schicht“ of the workflow (ADR-0030) matched when a
pool had a staffed shift at the moment of the evaluation — a confirmed, a
swapped **or a merely planned** shift, whether or not its technician could be
reached. The office asked for a stricter meaning: the chosen shift must be
**reachable at the moment the rule fires**. A planned shift nobody took over is
no duty one can rely on, and a technician without the channels the
administration requires (§11.9) cannot be reached.

The office also asked for a new action: when it fires, the ticket history gains
an internal comment that states the readiness at that moment — which shifts are
active, who has them, his display name and his mobile number, and whether a
shift is taken at all.

The mobile number of every user (ADR-0078) shall also stand in the readiness
calendar beside the duty of each user, so the colleagues reach each other fast.

## Decision

1. **A pool matches the condition `shift` when, at the moment of the
   evaluation, it has a shift that**
   - covers the moment — its span and, for a duty block, its weekdays and its
     daily window (ADR-0040),
   - is `CONFIRMED` — taken over by a technician (green in the calendar); a
     `PLANNED`, `DRAFT`, `SWAP_REQUESTED`, `DECLINED` or unstaffed shift does not
     count,
   - has a technician who fulfils the channel rule of the administration
     (`specs/10-notifications.md` §11.9: the required channels and the minimum
     number of confirmed channels) **and** has at least one confirmed channel —
     without a rule of the administration everybody would fulfil it, but a
     technician without any channel reaches nobody.
   With parallel shifts one reachable technician is enough. The operator `ne`
   matches a pool without such a shift.
2. **The target of a `notify` action keeps ADR-0030 decision 3**: it reaches
   the technicians who have a shift in the pool at this moment.
3. **The new action `readiness_note` („Bereitschaftslage notieren“)** writes an
   internal comment (`internal_comment`, actor `system`) into the history of
   the ticket. It lists every active pool by name; per pool every shift that
   covers the moment with its period, its state, its technician (display name,
   mobile number, reachable or not) or that it is not staffed or offered to the
   pool — and „keine aktive Schicht“ for a pool without one. The action has no
   configuration of its own.
4. **The readiness calendar names the mobile number** beside the technician of
   a shift. The shift list answers the number only to a role with
   `oncall.read_names`, checked by the server.

## Consequences

- Migration `0082` widens the check of `escalation_actions.type`.
- A rule that used the condition for a planned shift now waits until somebody
  confirms it — that is the intended change; the history of the firings shows
  the difference.
- The note contains personal data (names, mobile numbers): it is internal and
  never reaches the customer portal.
