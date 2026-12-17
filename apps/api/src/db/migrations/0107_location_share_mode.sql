-- The way a position is shared (`specs/20-location-sharing.md` §20.2, §20.4,
-- WP-M71-08): the colleague who presses the stage shares his own position —
-- once as a fixed point (`static`) or as a course for some minutes (`track`).
--
-- The request keeps the mode and the minutes the action named when it was
-- written, so a later change of the action never changes an open request.
-- A fixed point stays visible until the deadline of the deletion: its
-- `visible_until` is empty. The positions of the comments are fixed points.

ALTER TABLE "location_requests" ADD COLUMN "mode" text DEFAULT 'static' NOT NULL;
--> statement-breakpoint
ALTER TABLE "location_requests" ADD COLUMN "minutes" integer;
--> statement-breakpoint
ALTER TABLE "location_requests" ADD CONSTRAINT "location_requests_mode_check" CHECK ("mode" IN ('static', 'track'));
--> statement-breakpoint
ALTER TABLE "locations" ALTER COLUMN "visible_until" DROP NOT NULL;
--> statement-breakpoint
-- The position of a comment is a fixed point (§20.8): it rides with the
-- comment and never was a course.
UPDATE "locations" SET "visible_until" = NULL WHERE "request_id" IS NULL;
