-- A status carries no „final“ flag any more (WP-M68-04, owner 2026-12-16):
-- whether a ticket is finished follows from its key (`CLOSED`, `CANCELLED`,
-- `CLOSED_TICKET_STATUSES` in code), never from a property of the status.

ALTER TABLE "ticket_statuses" DROP COLUMN IF EXISTS "is_terminal";
