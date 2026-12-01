-- One notification per user, event and subject (`specs/10-notifications.md`
-- §11.18, ADR-0067): a repeated message updates its task instead of writing a
-- second row. The subject is the ticket, the shift or — for the alarm of a
-- failed delivery — the channel and its machine code.
ALTER TABLE "notification_items" ADD COLUMN "subject_key" text, ADD COLUMN "occurrences" integer DEFAULT 1 NOT NULL, ADD COLUMN "last_at" timestamp with time zone DEFAULT now() NOT NULL;
--> statement-breakpoint
UPDATE "notification_items" SET "last_at" = "created_at", "subject_key" = CASE
	WHEN "params" ? 'channel' AND "params" ? 'code' THEN 'channel:' || ("params"->>'channel') || ':' || ("params"->>'code')
	WHEN "ticket_no" IS NOT NULL AND "ticket_no" <> '' THEN 'ticket:' || "ticket_no"
	WHEN "shift_id" IS NOT NULL THEN 'shift:' || "shift_id"::text
	ELSE 'none'
END;
--> statement-breakpoint
-- The tasks that already exist twice merge into the newest one: it keeps the
-- time of the first message, counts every message and stays unread while one
-- of them is unread. The delivery attempts point at the kept task.
CREATE TEMPORARY TABLE "notification_item_merge" AS
SELECT
	"id",
	first_value("id") OVER w AS "keeper_id",
	count(*) OVER w AS "total",
	min("created_at") OVER w AS "first_at",
	bool_and("read_at" IS NOT NULL) OVER w AS "all_read",
	max("read_at") OVER w AS "last_read_at"
FROM "notification_items"
WINDOW w AS (PARTITION BY "user_id", "event_type", "subject_key" ORDER BY "created_at" DESC, "id" DESC ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING);
--> statement-breakpoint
UPDATE "notification_messages" AS m SET "notification_item_id" = g."keeper_id" FROM "notification_item_merge" AS g WHERE m."notification_item_id" = g."id" AND g."id" <> g."keeper_id";
--> statement-breakpoint
UPDATE "notification_items" AS i SET "occurrences" = g."total", "created_at" = g."first_at", "read_at" = CASE WHEN g."all_read" THEN g."last_read_at" ELSE NULL END FROM "notification_item_merge" AS g WHERE i."id" = g."keeper_id" AND g."id" = g."keeper_id" AND g."total" > 1;
--> statement-breakpoint
DELETE FROM "notification_items" AS i USING "notification_item_merge" AS g WHERE i."id" = g."id" AND g."id" <> g."keeper_id";
--> statement-breakpoint
DROP TABLE "notification_item_merge";
--> statement-breakpoint
ALTER TABLE "notification_items" ALTER COLUMN "subject_key" SET NOT NULL;
--> statement-breakpoint
CREATE UNIQUE INDEX "notification_items_user_event_subject_key" ON "notification_items" USING btree ("user_id", "event_type", "subject_key");
--> statement-breakpoint
CREATE INDEX "notification_items_user_id_last_at_idx" ON "notification_items" USING btree ("user_id", "last_at");
