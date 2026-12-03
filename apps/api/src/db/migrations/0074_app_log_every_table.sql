-- Every table writes to the audit log (ADR-0075): the row-change trigger of
-- migration 0073 now sits on every table of the schema, so no change of data
-- escapes the log whatever code path made it. An UPDATE names the columns that
-- changed — never their values. The event tables keep their own triggers and `audit_events` is a log itself.
CREATE OR REPLACE FUNCTION "app_log_row_change"() RETURNS trigger AS $$
DECLARE
	"entry_level" text;
	"row_json" jsonb;
	"changed" jsonb;
BEGIN
	"entry_level" := CASE WHEN TG_OP = 'UPDATE' THEN TG_ARGV[0] ELSE 'info' END;

	IF "app_log_allowed"("entry_level") THEN
		"row_json" := to_jsonb(CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END);

		IF TG_OP = 'UPDATE' THEN
			SELECT coalesce(jsonb_agg("e"."key" ORDER BY "e"."key"), '[]'::jsonb) INTO "changed"
			FROM jsonb_each("row_json") AS "e"
			WHERE to_jsonb(OLD) -> "e"."key" IS DISTINCT FROM "e"."value";
		END IF;

		INSERT INTO "app_logs" ("level", "source", "action", "details")
		VALUES ("entry_level", 'data', 'data.' || TG_TABLE_NAME || '.' || lower(TG_OP),
			jsonb_strip_nulls(jsonb_build_object(
				'table', TG_TABLE_NAME,
				'operation', lower(TG_OP),
				'rowId', coalesce("row_json" ->> 'id', "row_json" ->> 'key'),
				'changedColumns', "changed")));
	END IF;
	RETURN NULL;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
DO $$
DECLARE
	"t" record;
BEGIN
	FOR "t" IN
		SELECT "c"."relname" FROM "pg_class" "c"
		JOIN "pg_namespace" "n" ON "n"."oid" = "c"."relnamespace"
		WHERE "n"."nspname" = 'public' AND "c"."relkind" = 'r'
			AND "c"."relname" NOT IN ('app_logs', 'audit_events', 'ticket_events', 'oncall_events')
			AND NOT EXISTS (
				SELECT 1 FROM "pg_trigger" "g"
				WHERE "g"."tgrelid" = "c"."oid" AND "g"."tgfoid" = 'app_log_row_change'::regproc
			)
	LOOP
		EXECUTE format(
			'CREATE TRIGGER %I AFTER INSERT OR UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION app_log_row_change(%L)',
			"t"."relname" || '_app_log', "t"."relname", 'debug');
	END LOOP;
END;
$$;
