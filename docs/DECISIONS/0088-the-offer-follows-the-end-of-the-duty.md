# ADR-0088: The offer follows the end of the duty, not its start

- Status: accepted
- Date: 2026-12-16
- Stakeholders: administration of the readiness, technicians, office
- Amends: ADR-0078 (decision 1)

## Context

ADR-0078 gave the administration of the readiness the **offer**: a shift that
holds no duty goes back to the pool, every member is notified and the first
member who takes it holds it. The rule of that time was „a shift that **has not
started** may be offered“ — written for a shift that was one duty window, the
day or the block of a pool.

ADR-0080 changed the unit of the plan: **the plan of a pool is one shift per
week**. The shift of the office runs from Monday 07:00 to Friday 12:00 and
carries every block of the plan as its pattern. The offer of ADR-0078 was not
adjusted to it, and the two rules together closed the offer for the whole week:
from Monday 07:00 the shift „has started“, so the plan showed no offer at all
and the server answered `409 oncall_shift_started` — the same answer for the
claim and for the list of the offers.

The office reported the loss:

> „wir hatten das doch mal so, dass man schichten unter oncall nicht nur
> personen zuweisen kann sondern auch schichtgruppen, diese werden dann
> angeboten … und einer aus der schichtgruppe kann das dann annehmen … jetzt
> kann man nur noch fest zuweisen !!?“

Nothing was removed — the offer to a user group (WP-M53-08) was and is in the
code. The option simply disappeared from the weekly plan, because the shift of
the running week has begun by the time the admin opens the plan.

## Decision

1. **The offer follows the end of the duty.** A shift that holds no duty
   (`UNFILLED`, `DRAFT`, `PLANNED`, `DECLINED`) may be offered to its pool or
   to a user group while its duty still lies ahead (`ends_at > now`) — not only
   before it starts. A shift whose duty is over is closed; the answer is
   `409 oncall_shift_ended`.
2. **The claim follows the same rule.** The conditional update of the claim
   asks for a shift whose duty still lies ahead, so the member of the pool who
   takes the offer holds the rest of the week. The claim of a closed offer
   answers `409 oncall_shift_ended`.
3. **The list of the offers follows the same rule.**
   `GET /api/v1/oncall/offers` answers the offered shifts whose duty still
   lies ahead — the offer of the running week reaches the members.
4. **The interface shows the offer while the duty lasts.** The option group
   „Anbieten statt zuweisen“ of the weekly plan and the button „Anbieten“ of
   the shift dialog ask for a shift whose duty still lies ahead. The button
   „Übernehmen“ of the offered shift is shown while the duty lasts.
5. **The rules that keep the history stay as they are.** The delete of a shift
   that started (ADR-0047, ADR-0058, §4a.3), the confirmation of a shift that
   started and the swap of a shift that started keep their own rule — they
   protect what the office did, not the offer. The confirmation and the swap
   of the running week are work of their own (WP-M70-02).

## Consequences

- The plan of the running week offers its unstaffed shift again: the admin
  assigns a fixed technician or offers the week to the pool or to a group.
- The offer of a shift whose duty is over is refused with a new code,
  `oncall_shift_ended`; `oncall_shift_started` keeps its meaning for the
  confirmation, the swap and the delete.
- The claimer of a week that has begun holds the rest of it: the shift is
  `CONFIRMED` with `confirmed_at` of the moment of the claim.
- No migration and no new column: the rule reads the `ends_at` that every
  shift already carries.
