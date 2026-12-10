-- The mention of a colleague in a comment of a ticket (ADR-0085): `@Name` in a
-- normal or an internal comment sends `ticket.mentioned` to that colleague.
ALTER TABLE "outbox" DROP CONSTRAINT "outbox_event_type_check";
--> statement-breakpoint
ALTER TABLE "outbox" ADD CONSTRAINT "outbox_event_type_check" CHECK ("outbox"."event_type" IN ('ticket.created', 'ticket.assigned', 'ticket.mentioned', 'ticket.assignment_answered', 'ticket.escalated', 'ticket.resolved', 'oncall.assigned', 'oncall.swap_requested', 'oncall.unconfirmed_reminder', 'oncall.released', 'oncall.offered', 'oncall.mentioned', 'oncall.shift_reminder', 'channel.health_warning', 'notification.delivery_failed', 'ticket.reporter'));
