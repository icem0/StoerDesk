-- The contacts of an object (ADR-0076, WP-M51-02): the people a report names as
-- the contact of the installation, offered on every new ticket of the object.
CREATE TABLE "object_contacts" (
	"id" uuid DEFAULT gen_uuid_v7() NOT NULL,
	"object_id" uuid NOT NULL,
	"name" text NOT NULL,
	"email" text,
	"phone" text,
	"role" text,
	"source" text NOT NULL,
	"external_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "object_contacts_id_pk" PRIMARY KEY ("id"),
	CONSTRAINT "object_contacts_object_id_fk" FOREIGN KEY ("object_id") REFERENCES "objects"("id") ON DELETE CASCADE,
	CONSTRAINT "object_contacts_source_check" CHECK ("source" IN ('report', 'staff', 'bma')),
	CONSTRAINT "object_contacts_reach_check" CHECK ("email" IS NOT NULL OR "phone" IS NOT NULL)
);
--> statement-breakpoint
CREATE INDEX "object_contacts_object_id_idx" ON "object_contacts" USING btree ("object_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "object_contacts_object_email_key" ON "object_contacts" USING btree ("object_id", lower("email")) WHERE "email" IS NOT NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX "object_contacts_object_phone_key" ON "object_contacts" USING btree ("object_id", "phone") WHERE "phone" IS NOT NULL;
--> statement-breakpoint
-- The row-change log of ADR-0075 covers the new table as well (migration 0074
-- puts it on every table that exists at that time).
CREATE TRIGGER "object_contacts_app_log" AFTER INSERT OR UPDATE OR DELETE ON "object_contacts"
	FOR EACH ROW EXECUTE FUNCTION "app_log_row_change"('debug');
