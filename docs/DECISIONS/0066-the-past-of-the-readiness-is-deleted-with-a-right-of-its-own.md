# ADR-0066: The past of the readiness is deleted with a right of its own

- Status: accepted
- Date: 2026-12-01
- Stakeholders: admin, office, on-call technicians
- Amends: ADR-0047, ADR-0058, `specs/04-oncall.md` §4a.3

## Context

ADR-0047 and ADR-0058 keep a shift that started and held the duty in the
history: a `CONFIRMED` or `SWAP_REQUESTED` shift that started, every shift that
was confirmed at some moment, and a published shift that started. The delete
answers `409 oncall_shift_locked` for everybody, the admin included.

In practice the administration of an installation also has to clean up the
past: a test pool, a plan that was generated twice, a shift entered for the
wrong technician. Today the admin confirms the delete, reads the warning that
the shift lies in the past — and stops there. There is no way to remove it.

ADR-0058 rejected „a second right for the delete of a confirmed shift" for the
**future**. The past is a different case: the shift was held, its history is
the record of the office, and its delete must stay rare and deliberate.

## Decision

1. **A right of its own: `oncall.delete_past`.** It is a key of the permission
   catalog (`specs/01-rbac.md` §3.3). It belongs to no default role except
   `admin`, which holds every key of the catalog; the administration grants it
   to a role or to a colleague like any other key. No check of a role name.
2. **The delete of the past is asked for explicitly.**
   `DELETE /api/v1/oncall/shifts/:id?past=true`. The route keeps the guard
   `oncall.admin`. Without `past=true` the lock answers `409` as before, so a
   normal delete never removes history by accident. With `past=true` and
   without `oncall.delete_past` the service answers `403 forbidden`; the
   service checks the right itself, so the rule holds whoever calls it.
3. **Three warnings in the interface.** The confirmation of the delete; then,
   after the lock of the server, the warning that the shift lies in the past;
   then a last warning that the shift and its history are lost for good. Only
   the last button sends `past=true`. A user without the right ends at the
   lock, as today.
4. **Nobody is notified.** The duty of a shift of the past was held; there is
   nothing left to release, so `oncall.released` is not enqueued.
5. **The trace.** The event `shift_deleted` carries `past: true`, and goes with
   the shift (ADR-0058, `ON DELETE CASCADE`). The API log names the user who
   removed a shift of the past.

## Alternatives

- **Allow it to every admin without a key:** rejected. A hard-coded role check
  contradicts the permission catalog, and the past would be one click away for
  every admin.
- **A soft delete (`CANCELLED`/hidden):** rejected for this version, for the
  reasons of ADR-0058 (coupling, iCal, warnings, statistics).
- **Keep an audit row outside `oncall_events`:** deferred; the instance has no
  audit table yet. The API log keeps the trace.

## Consequences

- The admin (and whoever receives the key) can remove a shift of the past after
  three warnings.
- Every other user keeps the lock of ADR-0047 and ADR-0058.
- The weekly plan of the planning section keeps its delete button locked for
  the past; the delete of the past lives in the dialog of the shift.
