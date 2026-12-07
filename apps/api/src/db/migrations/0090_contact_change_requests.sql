-- Vorschläge „Ich bin der neue Ansprechpartner“ (ADR-0082 §4–§6, WP-M57-03): ein
-- Melder kann den Ansprechpartner eines Objekts nur vorschlagen; das Büro gibt frei
-- oder lehnt ab, eine Freigabe schreibt nach BMAcloud. BMAcloud behält recht.
CREATE TABLE "contact_change_requests" (
	"id" uuid DEFAULT gen_uuid_v7() NOT NULL,
	"object_id" uuid NOT NULL,
	"slot" text DEFAULT 'ansprechp' NOT NULL,
	"given_name" text DEFAULT '' NOT NULL,
	"family_name" text NOT NULL,
	"email" text,
	"phone" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"decided_by_user_id" uuid,
	"decided_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "contact_change_requests_id_pk" PRIMARY KEY ("id"),
	CONSTRAINT "contact_change_requests_object_id_fk" FOREIGN KEY ("object_id") REFERENCES "objects"("id") ON DELETE CASCADE,
	CONSTRAINT "contact_change_requests_decided_by_fk" FOREIGN KEY ("decided_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL,
	CONSTRAINT "contact_change_requests_slot_check" CHECK ("slot" IN ('ansprechp')),
	CONSTRAINT "contact_change_requests_status_check" CHECK ("status" IN ('pending', 'approved', 'rejected', 'superseded')),
	CONSTRAINT "contact_change_requests_reach_check" CHECK ("email" IS NOT NULL OR "phone" IS NOT NULL)
);
--> statement-breakpoint
CREATE INDEX "contact_change_requests_object_status_idx" ON "contact_change_requests" USING btree ("object_id", "status");
--> statement-breakpoint
CREATE TRIGGER "contact_change_requests_app_log" AFTER INSERT OR UPDATE OR DELETE ON "contact_change_requests"
	FOR EACH ROW EXECUTE FUNCTION "app_log_row_change"('debug');
