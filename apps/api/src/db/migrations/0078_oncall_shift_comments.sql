-- The comments of a readiness shift (ADR-0078, `specs/04-oncall.md` §4a.11.3):
-- the parties of a shift talk from the moment it is planned. A comment
-- notifies nobody but the users it mentions with `@`.
CREATE TABLE "oncall_shift_comments" (
	"id" uuid PRIMARY KEY DEFAULT gen_uuid_v7() NOT NULL,
	"shift_id" uuid NOT NULL,
	"author_user_id" uuid,
	"body" text NOT NULL,
	"mentions" uuid[] DEFAULT '{}' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "oncall_shift_comments_body_length_check" CHECK (LENGTH("body") BETWEEN 1 AND 2000 AND TRIM("body") = "body")
);
--> statement-breakpoint
ALTER TABLE "oncall_shift_comments" ADD CONSTRAINT "oncall_shift_comments_shift_id_oncall_shifts_id_fk" FOREIGN KEY ("shift_id") REFERENCES "public"."oncall_shifts"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "oncall_shift_comments" ADD CONSTRAINT "oncall_shift_comments_author_user_id_users_id_fk" FOREIGN KEY ("author_user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "oncall_shift_comments_shift_id_created_at_idx" ON "oncall_shift_comments" USING btree ("shift_id", "created_at");
--> statement-breakpoint
-- Append-only like the ticket comments: no edit and no delete. Only the
-- cascades of the foreign keys pass — the delete of a shift removes its
-- comments, the delete of a user clears the author.
CREATE OR REPLACE FUNCTION oncall_shift_comment_append_only()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
	IF pg_trigger_depth() > 1 THEN
		IF TG_OP = 'DELETE' THEN
			RETURN OLD;
		END IF;

		RETURN NEW;
	END IF;

	RAISE EXCEPTION 'oncall_shift_comment_append_only' USING ERRCODE = 'raise_exception';
END;
$function$;
--> statement-breakpoint
CREATE TRIGGER oncall_shift_comments_is_append_only
	BEFORE UPDATE OR DELETE ON "oncall_shift_comments"
	FOR EACH ROW
	EXECUTE FUNCTION oncall_shift_comment_append_only();
--> statement-breakpoint
-- The audit log of the installation sees every table (ADR-0075): the row-change trigger
-- of migration 0074 is set on the new table as well.
CREATE TRIGGER "oncall_shift_comments_app_log" AFTER INSERT OR UPDATE OR DELETE ON "oncall_shift_comments" FOR EACH ROW EXECUTE FUNCTION app_log_row_change('debug');
