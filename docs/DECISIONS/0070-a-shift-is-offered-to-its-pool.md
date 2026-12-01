# ADR-0070: A shift is offered to its pool — the key `oncall.offer` offers, a pool member claims

- Status: proposed
- Date: 2026-12-01
- Stakeholders: office, distributor, technicians
- Amends: `specs/04-oncall.md` §4a.3, §4a.8

## Context

A shift can only be assigned to one technician today (`PATCH /oncall/shifts/:id`,
`oncall.admin`). The office wants to offer a shift to the whole pool and let a
member take it, and the person who plans must not need the administrator role: a
role such as „Einteiler“ (distributor) plans the readiness and offers shifts.

## Decision

1. **New permission key `oncall.offer`**: offers a shift of a pool to the pool
   and withdraws the offer. Default roles: `admin` only (the key joins
   `PERMISSION_KEYS`); the administration grants it to any role, e.g. a
   distributor. `oncall.plan` and `oncall.admin` do not imply it.
2. **New shift state `OFFERED`**: a shift that has not started, without a
   technician (`user_id` is cleared), visible to every pool member. It does not
   count for the ticket coupling (like `UNFILLED`). Allowed from `UNFILLED`,
   `DRAFT`, `PLANNED` and `DECLINED`; a `CONFIRMED` shift is swapped, not offered.
3. **Claim**: `POST /api/v1/oncall/shifts/:id/claim` (`oncall.confirm`, member of
   the pool). Atomic `UPDATE … WHERE state='OFFERED'`; the loser gets
   `409 oncall_shift_taken`. A shift that started cannot be claimed.
4. **Approval follows `oncall.swap_requires_admin_approval`** (no new setting):
   `true` → the shift becomes `DRAFT` with the claimant (the existing publish by
   `oncall.admin` is the approval); `false` → `CONFIRMED` at once.
5. **Withdraw**: `DELETE /api/v1/oncall/shifts/:id/offer` (`oncall.offer`) returns
   the shift to `UNFILLED`.
6. **History**: the events `shift_offered`, `shift_offer_withdrawn` and
   `shift_claimed` in `oncall_events`; every pool member gets an inbox task
   when a shift is offered (notification part in WP-M49-02).

## Consequences

- Migration widens the state check of `oncall_shifts` by `OFFERED`.
- The delete rules of ADR-0047/ADR-0058 stay: `OFFERED` is deletable like `UNFILLED`.
