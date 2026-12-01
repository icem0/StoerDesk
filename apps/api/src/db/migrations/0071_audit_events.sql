-- The protocol of the instance (ADR-0071, `specs/14-nfr.md` §15.4): one row per
-- change of the administration, per sign-in, sign-out and password reset. The
-- actor is an id without a foreign key plus the label it had at the time, so a
-- deleted user leaves the row untouched and no cascade ever updates it.
CREATE TABLE "audit_events" (
	"id" uuid DEFAULT gen_uuid_v7() NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"area" text NOT NULL,
	"action" text NOT NULL,
	"actor_kind" text NOT NULL,
	"actor_user_id" uuid,
	"actor_label" text,
	"ip" text,
	"method" text,
	"route" text,
	"target" text,
	"status_code" integer,
	"outcome" text NOT NULL,
	"changes" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"details" jsonb DEFAULT '{}'::jsonb NOT NULL,
	CONSTRAINT "audit_events_id_pk" PRIMARY KEY ("id"),
	CONSTRAINT "audit_events_outcome_check" CHECK ("outcome" IN ('ok', 'denied', 'failed'))
);
--> statement-breakpoint
CREATE INDEX "audit_events_at_idx" ON "audit_events" USING btree ("at");
--> statement-breakpoint
CREATE INDEX "audit_events_actor_at_idx" ON "audit_events" USING btree ("actor_user_id", "at");
--> statement-breakpoint
-- Append-only like ticket_events, oncall_events and ticket_purges: no UPDATE at
-- all; a DELETE passes only for a row older than 365 days, the retention of
-- the protocol. The exception names the code only.
CREATE OR REPLACE FUNCTION audit_events_append_only()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
	IF TG_OP = 'DELETE' AND OLD.at < now() - interval '365 days' THEN
		RETURN OLD;
	END IF;

	RAISE EXCEPTION 'audit_events_append_only: %', TG_OP USING ERRCODE = 'raise_exception';
END;
$function$;
--> statement-breakpoint
CREATE TRIGGER audit_events_is_append_only
	BEFORE UPDATE OR DELETE ON "audit_events"
	FOR EACH ROW
	EXECUTE FUNCTION audit_events_append_only();
