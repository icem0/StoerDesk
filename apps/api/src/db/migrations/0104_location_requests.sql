-- The position of a colleague (`specs/20-location-sharing.md` §20.4, ADR-0089,
-- WP-M71-01): the request of the workflow and the position the colleague
-- shares after his tap. Both tables are one unit — the data model of the
-- feature is one migration.
--
-- The CHECK of the action types learns the new type `request_location` (the
-- way `0098` did it for `capture_text`), and the CHECK of the event types of
-- the outbox learns `ticket.location_requested` — the task of the colleague in
-- his inbox.

CREATE TABLE "location_requests" (
	"id" uuid DEFAULT gen_uuid_v7() NOT NULL,
	"ticket_id" uuid NOT NULL,
	"rule_key" text NOT NULL,
	"action_key" text NOT NULL,
	"user_id" uuid NOT NULL,
	"requested_by_user_id" uuid,
	"status" text DEFAULT 'pending' NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"answered_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "location_requests_id_pk" PRIMARY KEY ("id"),
	CONSTRAINT "location_requests_ticket_id_fk" FOREIGN KEY ("ticket_id") REFERENCES "tickets"("id") ON DELETE CASCADE,
	CONSTRAINT "location_requests_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE,
	CONSTRAINT "location_requests_requested_by_fk" FOREIGN KEY ("requested_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL,
	CONSTRAINT "location_requests_status_check" CHECK ("status" IN ('pending', 'accepted', 'declined', 'expired'))
);
--> statement-breakpoint
CREATE INDEX "location_requests_ticket_id_idx" ON "location_requests" USING btree ("ticket_id");
--> statement-breakpoint
CREATE INDEX "location_requests_user_id_idx" ON "location_requests" USING btree ("user_id");
--> statement-breakpoint
CREATE INDEX "location_requests_status_idx" ON "location_requests" USING btree ("status");
--> statement-breakpoint
-- One **open** request per colleague and ticket: a rule that fires twice (the
-- minute scan) writes no second one (§20.2).
CREATE UNIQUE INDEX "location_requests_open_ticket_user_key" ON "location_requests" USING btree ("ticket_id", "user_id") WHERE "status" = 'pending';
--> statement-breakpoint
CREATE TABLE "locations" (
	"id" uuid DEFAULT gen_uuid_v7() NOT NULL,
	"ticket_id" uuid NOT NULL,
	"request_id" uuid,
	"user_id" uuid NOT NULL,
	"latitude" double precision NOT NULL,
	"longitude" double precision NOT NULL,
	"accuracy_m" double precision,
	"visible_until" timestamp with time zone NOT NULL,
	"captured_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "locations_id_pk" PRIMARY KEY ("id"),
	CONSTRAINT "locations_ticket_id_fk" FOREIGN KEY ("ticket_id") REFERENCES "tickets"("id") ON DELETE CASCADE,
	CONSTRAINT "locations_request_id_fk" FOREIGN KEY ("request_id") REFERENCES "location_requests"("id") ON DELETE SET NULL,
	CONSTRAINT "locations_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
);
--> statement-breakpoint
CREATE INDEX "locations_ticket_id_idx" ON "locations" USING btree ("ticket_id");
--> statement-breakpoint
CREATE INDEX "locations_request_id_idx" ON "locations" USING btree ("request_id");
--> statement-breakpoint
CREATE INDEX "locations_user_id_idx" ON "locations" USING btree ("user_id");
--> statement-breakpoint
-- Every table of the schema carries the log trigger of the instance (§15): the
-- trigger names the changed columns, never their values — a position is
-- personal data and stays out of the log.
CREATE TRIGGER "location_requests_app_log" AFTER INSERT OR UPDATE OR DELETE ON "location_requests"
	FOR EACH ROW EXECUTE FUNCTION "app_log_row_change"('debug');
--> statement-breakpoint
CREATE TRIGGER "locations_app_log" AFTER INSERT OR UPDATE OR DELETE ON "locations"
	FOR EACH ROW EXECUTE FUNCTION "app_log_row_change"('debug');
--> statement-breakpoint
ALTER TABLE "escalation_actions" DROP CONSTRAINT "escalation_actions_type_check";
--> statement-breakpoint
ALTER TABLE "escalation_actions" ADD CONSTRAINT "escalation_actions_type_check" CHECK ("type" IN ('notify','webhook','history','status_change','offer','assign','notify_reporter','readiness_note','capture_text','request_location'));
--> statement-breakpoint
ALTER TABLE "outbox" DROP CONSTRAINT "outbox_event_type_check";
--> statement-breakpoint
ALTER TABLE "outbox" ADD CONSTRAINT "outbox_event_type_check" CHECK ("outbox"."event_type" IN ('ticket.created', 'ticket.assigned', 'ticket.mentioned', 'ticket.assignment_answered', 'ticket.escalated', 'ticket.resolved', 'ticket.location_requested', 'oncall.assigned', 'oncall.swap_requested', 'oncall.unconfirmed_reminder', 'oncall.released', 'oncall.offered', 'oncall.mentioned', 'oncall.shift_reminder', 'channel.health_warning', 'notification.delivery_failed', 'ticket.reporter'));
