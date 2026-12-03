-- The readiness works together (ADR-0078, `specs/04-oncall.md` §4a.11).
--
-- A shift without a technician is offered to its pool: the shift stores when
-- and by whom. The first member who claims it holds it.
ALTER TABLE "oncall_shifts" ADD COLUMN "offered_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "oncall_shifts" ADD COLUMN "offered_by_user_id" uuid;
--> statement-breakpoint
ALTER TABLE "oncall_shifts" ADD CONSTRAINT "oncall_shifts_offered_by_user_id_users_id_fk" FOREIGN KEY ("offered_by_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
-- The three readiness events of ADR-0078 join the readiness events of the
-- outbox: the offer to the pool, the mention in a comment and the personal
-- reminder before a shift.
ALTER TABLE "outbox" DROP CONSTRAINT "outbox_event_type_check";
--> statement-breakpoint
ALTER TABLE "outbox" ADD CONSTRAINT "outbox_event_type_check" CHECK ("outbox"."event_type" IN ('ticket.created', 'ticket.assigned', 'ticket.assignment_answered', 'ticket.escalated', 'ticket.resolved', 'oncall.assigned', 'oncall.swap_requested', 'oncall.unconfirmed_reminder', 'oncall.released', 'oncall.offered', 'oncall.mentioned', 'oncall.shift_reminder', 'channel.health_warning', 'notification.delivery_failed', 'ticket.reporter'));
