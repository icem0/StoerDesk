# ADR-0066: The delete of a past shift is a right of its own

- Status: accepted
- Date: 2026-11-30
- Stakeholders: admin, office
- Amends: ADR-0047 and ADR-0058 (the lock of a shift that held the duty), `specs/01-rbac.md` §3.3

## Context

ADR-0047 and ADR-0058 keep a shift that started and held the duty in the
history: a confirmed or swapped shift, a shift that was confirmed at some
moment and a published shift that started answer `409 oncall_shift_locked`.
ADR-0058 rejected a second right for the delete.

The admin asked for the way out: an old shift must be deletable even when the
records of the duty are destroyed with it — but only deliberately, with a
second warning that names the loss, and only for the admin.

## Decision

1. **A new permission key `oncall.delete_history`.** It belongs to the role
   `admin` only (the default matrix gives the admin every key). The
   administration may grant it to another role or user; no other system role
   holds it.
2. **The delete of a past shift is an explicit second step.**
   `DELETE /api/v1/oncall/shifts/:id?history=true` lifts the locks of ADR-0047
   and ADR-0058. Without the flag the locks answer as before. With the flag and
   without the key the route answers `403 forbidden`. The right of the plan
   (`oncall.admin`) stays necessary as well.
3. **Two questions in the interface.** For a user with the key, the delete of a
   shift that has started asks twice: the usual „Endgültig löschen“ and then a
   warning that the shift lies in the past and that its records (confirmation,
   swap, history) are destroyed for good. Only then the request with
   `history=true` leaves. A user without the key keeps the disabled button.
4. **The records go with the shift** (`ON DELETE CASCADE`, ADR-0058 decision
   5). The technician who held the shift is informed as before
   (`oncall.released`).

## Alternatives

- **Check the role `admin` instead of a key:** rejected. Every right of this
  product is a key (§5); the key lets the admin hand the right on and keeps the
  guard, the UI and the matrix consistent.
- **A flag without a second question:** rejected. The delete destroys records
  that cannot be restored.

## Consequences

- The seed adds the key and grants it to the admin on every installation.
- A past shift is deletable by the admin; the history of the duty is gone with
  it.
