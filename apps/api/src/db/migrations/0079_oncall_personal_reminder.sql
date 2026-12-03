-- The personal reminder before a shift (ADR-0078, `specs/04-oncall.md`
-- §4a.11.4): every user decides for himself whether, how long before and how
-- loud he is reminded of his own shifts.
CREATE TABLE "oncall_reminder_preferences" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"lead_amount" integer DEFAULT 1 NOT NULL,
	"lead_unit" text DEFAULT 'days' NOT NULL,
	"priority" text DEFAULT 'normal' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "oncall_reminder_preferences_lead_amount_check" CHECK ("lead_amount" BETWEEN 1 AND 99),
	CONSTRAINT "oncall_reminder_preferences_lead_unit_check" CHECK ("lead_unit" IN ('hours', 'days')),
	CONSTRAINT "oncall_reminder_preferences_priority_check" CHECK ("priority" IN ('low', 'normal', 'high', 'urgent'))
);
--> statement-breakpoint
ALTER TABLE "oncall_reminder_preferences" ADD CONSTRAINT "oncall_reminder_preferences_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
-- One reminder per shift and user: the scan of every minute never repeats it.
CREATE TABLE "oncall_shift_reminders_sent" (
	"shift_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"sent_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "oncall_shift_reminders_sent_pk" PRIMARY KEY ("shift_id", "user_id")
);
--> statement-breakpoint
ALTER TABLE "oncall_shift_reminders_sent" ADD CONSTRAINT "oncall_shift_reminders_sent_shift_id_oncall_shifts_id_fk" FOREIGN KEY ("shift_id") REFERENCES "public"."oncall_shifts"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "oncall_shift_reminders_sent" ADD CONSTRAINT "oncall_shift_reminders_sent_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
-- The audit log of the installation sees every table (ADR-0075, migration 0074).
CREATE TRIGGER "oncall_reminder_preferences_app_log" AFTER INSERT OR UPDATE OR DELETE ON "oncall_reminder_preferences" FOR EACH ROW EXECUTE FUNCTION app_log_row_change('debug');
--> statement-breakpoint
CREATE TRIGGER "oncall_shift_reminders_sent_app_log" AFTER INSERT OR UPDATE OR DELETE ON "oncall_shift_reminders_sent" FOR EACH ROW EXECUTE FUNCTION app_log_row_change('debug');
