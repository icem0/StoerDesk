-- The audit log records the changes of the data itself (ADR-0069): a trigger
-- writes one `app_logs` row per ticket event, per on-call event and per row
-- change of the configuration tables, whatever code path made the change.
-- A row carries the table, the operation and the id — never a column value.
CREATE FUNCTION "app_log_allowed"("entry_level" text) RETURNS boolean AS $$
	SELECT CASE "entry_level" WHEN 'error' THEN 0 WHEN 'warn' THEN 1 WHEN 'info' THEN 2 ELSE 3 END
		<= CASE coalesce((SELECT "value" #>> '{}' FROM "settings" WHERE "key" = 'logging.level'), 'info')
			WHEN 'error' THEN 0 WHEN 'warn' THEN 1 WHEN 'info' THEN 2 WHEN 'debug' THEN 3 ELSE 2 END;
$$ LANGUAGE sql STABLE;
--> statement-breakpoint
CREATE FUNCTION "app_log_ticket_event"() RETURNS trigger AS $$
BEGIN
	IF "app_log_allowed"('info') THEN
		INSERT INTO "app_logs" ("level", "source", "action", "actor_id", "details")
		VALUES ('info', 'ticket', 'ticket.' || NEW."type", NEW."actor_user_id",
			jsonb_build_object('ticketId', NEW."ticket_id", 'eventId', NEW."id", 'actorKind', NEW."actor_kind"));
	END IF;
	RETURN NULL;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER "ticket_events_app_log" AFTER INSERT ON "ticket_events"
	FOR EACH ROW EXECUTE FUNCTION "app_log_ticket_event"();
--> statement-breakpoint
CREATE FUNCTION "app_log_oncall_event"() RETURNS trigger AS $$
BEGIN
	IF "app_log_allowed"('info') THEN
		INSERT INTO "app_logs" ("level", "source", "action", "actor_id", "details")
		VALUES ('info', 'oncall', 'oncall.' || coalesce(NEW."payload" ->> 'type', 'event'), NEW."actor_user_id",
			jsonb_build_object('shiftId', NEW."shift_id", 'eventId', NEW."id", 'actorKind', NEW."actor_kind"));
	END IF;
	RETURN NULL;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER "oncall_events_app_log" AFTER INSERT ON "oncall_events"
	FOR EACH ROW EXECUTE FUNCTION "app_log_oncall_event"();
--> statement-breakpoint
-- The first argument is the level of an UPDATE: `info` for configuration,
-- `debug` for the tables that change all day long.
CREATE FUNCTION "app_log_row_change"() RETURNS trigger AS $$
DECLARE
	"entry_level" text;
	"row_json" jsonb;
	"row_id" text;
BEGIN
	"entry_level" := CASE WHEN TG_OP = 'UPDATE' THEN TG_ARGV[0] ELSE 'info' END;

	IF "app_log_allowed"("entry_level") THEN
		"row_json" := to_jsonb(CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END);
		"row_id" := coalesce("row_json" ->> 'id', "row_json" ->> 'key');
		INSERT INTO "app_logs" ("level", "source", "action", "details")
		VALUES ("entry_level", 'data', 'data.' || TG_TABLE_NAME || '.' || lower(TG_OP),
			jsonb_build_object('table', TG_TABLE_NAME, 'operation', lower(TG_OP), 'rowId', "row_id"));
	END IF;
	RETURN NULL;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
CREATE TRIGGER "users_app_log" AFTER INSERT OR UPDATE OR DELETE ON "users" FOR EACH ROW EXECUTE FUNCTION "app_log_row_change"('info');
--> statement-breakpoint
CREATE TRIGGER "roles_app_log" AFTER INSERT OR UPDATE OR DELETE ON "roles" FOR EACH ROW EXECUTE FUNCTION "app_log_row_change"('info');
--> statement-breakpoint
CREATE TRIGGER "role_permissions_app_log" AFTER INSERT OR UPDATE OR DELETE ON "role_permissions" FOR EACH ROW EXECUTE FUNCTION "app_log_row_change"('info');
--> statement-breakpoint
CREATE TRIGGER "user_roles_app_log" AFTER INSERT OR UPDATE OR DELETE ON "user_roles" FOR EACH ROW EXECUTE FUNCTION "app_log_row_change"('info');
--> statement-breakpoint
CREATE TRIGGER "user_permissions_app_log" AFTER INSERT OR UPDATE OR DELETE ON "user_permissions" FOR EACH ROW EXECUTE FUNCTION "app_log_row_change"('info');
--> statement-breakpoint
CREATE TRIGGER "groups_app_log" AFTER INSERT OR UPDATE OR DELETE ON "groups" FOR EACH ROW EXECUTE FUNCTION "app_log_row_change"('info');
--> statement-breakpoint
CREATE TRIGGER "user_groups_app_log" AFTER INSERT OR UPDATE OR DELETE ON "user_groups" FOR EACH ROW EXECUTE FUNCTION "app_log_row_change"('info');
--> statement-breakpoint
CREATE TRIGGER "api_keys_app_log" AFTER INSERT OR UPDATE OR DELETE ON "api_keys" FOR EACH ROW EXECUTE FUNCTION "app_log_row_change"('debug');
--> statement-breakpoint
CREATE TRIGGER "webhook_endpoints_app_log" AFTER INSERT OR UPDATE OR DELETE ON "webhook_endpoints" FOR EACH ROW EXECUTE FUNCTION "app_log_row_change"('info');
--> statement-breakpoint
CREATE TRIGGER "settings_app_log" AFTER INSERT OR UPDATE OR DELETE ON "settings" FOR EACH ROW EXECUTE FUNCTION "app_log_row_change"('info');
--> statement-breakpoint
CREATE TRIGGER "objects_app_log" AFTER INSERT OR UPDATE OR DELETE ON "objects" FOR EACH ROW EXECUTE FUNCTION "app_log_row_change"('info');
--> statement-breakpoint
CREATE TRIGGER "object_assignments_app_log" AFTER INSERT OR UPDATE OR DELETE ON "object_assignments" FOR EACH ROW EXECUTE FUNCTION "app_log_row_change"('info');
--> statement-breakpoint
CREATE TRIGGER "tickets_app_log" AFTER INSERT OR UPDATE OR DELETE ON "tickets" FOR EACH ROW EXECUTE FUNCTION "app_log_row_change"('debug');
--> statement-breakpoint
CREATE TRIGGER "notification_channels_app_log" AFTER INSERT OR UPDATE OR DELETE ON "notification_channels" FOR EACH ROW EXECUTE FUNCTION "app_log_row_change"('info');
--> statement-breakpoint
CREATE TRIGGER "notification_accounts_app_log" AFTER INSERT OR UPDATE OR DELETE ON "notification_accounts" FOR EACH ROW EXECUTE FUNCTION "app_log_row_change"('info');
--> statement-breakpoint
CREATE TRIGGER "oncall_pools_app_log" AFTER INSERT OR UPDATE OR DELETE ON "oncall_pools" FOR EACH ROW EXECUTE FUNCTION "app_log_row_change"('info');
--> statement-breakpoint
CREATE TRIGGER "oncall_shifts_app_log" AFTER INSERT OR UPDATE OR DELETE ON "oncall_shifts" FOR EACH ROW EXECUTE FUNCTION "app_log_row_change"('debug');
--> statement-breakpoint
CREATE TRIGGER "escalation_stages_app_log" AFTER INSERT OR UPDATE OR DELETE ON "escalation_stages" FOR EACH ROW EXECUTE FUNCTION "app_log_row_change"('info');
--> statement-breakpoint
CREATE TRIGGER "escalation_rules_app_log" AFTER INSERT OR UPDATE OR DELETE ON "escalation_rules" FOR EACH ROW EXECUTE FUNCTION "app_log_row_change"('info');
--> statement-breakpoint
CREATE TRIGGER "escalation_actions_app_log" AFTER INSERT OR UPDATE OR DELETE ON "escalation_actions" FOR EACH ROW EXECUTE FUNCTION "app_log_row_change"('info');
--> statement-breakpoint
CREATE TRIGGER "escalation_firings_app_log" AFTER INSERT ON "escalation_firings" FOR EACH ROW EXECUTE FUNCTION "app_log_row_change"('info');
--> statement-breakpoint
CREATE TRIGGER "ticket_statuses_app_log" AFTER INSERT OR UPDATE OR DELETE ON "ticket_statuses" FOR EACH ROW EXECUTE FUNCTION "app_log_row_change"('info');
--> statement-breakpoint
CREATE TRIGGER "text_templates_app_log" AFTER INSERT OR UPDATE OR DELETE ON "text_templates" FOR EACH ROW EXECUTE FUNCTION "app_log_row_change"('info');
--> statement-breakpoint
CREATE TRIGGER "detected_errors_app_log" AFTER INSERT OR UPDATE OR DELETE ON "detected_errors" FOR EACH ROW EXECUTE FUNCTION "app_log_row_change"('info');
--> statement-breakpoint
CREATE TRIGGER "outbox_app_log" AFTER INSERT OR UPDATE ON "outbox" FOR EACH ROW EXECUTE FUNCTION "app_log_row_change"('debug');
--> statement-breakpoint
CREATE TRIGGER "webhook_deliveries_app_log" AFTER INSERT OR UPDATE ON "webhook_deliveries" FOR EACH ROW EXECUTE FUNCTION "app_log_row_change"('debug');
--> statement-breakpoint
CREATE TRIGGER "bma_sync_runs_app_log" AFTER INSERT OR UPDATE ON "bma_sync_runs" FOR EACH ROW EXECUTE FUNCTION "app_log_row_change"('info');
--> statement-breakpoint
CREATE TRIGGER "update_runs_app_log" AFTER INSERT OR UPDATE ON "update_runs" FOR EACH ROW EXECUTE FUNCTION "app_log_row_change"('info');
