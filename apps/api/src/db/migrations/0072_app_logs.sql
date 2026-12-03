-- The audit log of the installation (ADR-0075): who did what, when. Append
-- only by convention; the retention job is the only delete. `actor_id` has no
-- foreign key, so the log outlives a deleted user.
CREATE TABLE "app_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_uuid_v7() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"level" text NOT NULL,
	"source" text NOT NULL,
	"action" text NOT NULL,
	"method" text,
	"path" text,
	"status" integer,
	"duration_ms" integer,
	"actor_id" uuid,
	"code" text,
	"request_id" text,
	"details" jsonb DEFAULT '{}'::jsonb NOT NULL,
	CONSTRAINT "app_logs_level_check" CHECK ("app_logs"."level" in ('error', 'warn', 'info', 'debug'))
);
--> statement-breakpoint
CREATE INDEX "app_logs_created_at_idx" ON "app_logs" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "app_logs_actor_idx" ON "app_logs" USING btree ("actor_id","created_at");--> statement-breakpoint
CREATE INDEX "app_logs_level_idx" ON "app_logs" USING btree ("level","created_at");
