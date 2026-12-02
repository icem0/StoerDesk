-- The offer of a shift to a user group (ADR-0072, `specs/04-oncall.md`
-- §4a.11.1, WP-M50-08): the admin of the readiness offers a shift to its pool
-- or to a user group; the members of the group receive it and may claim it.
ALTER TABLE "oncall_shifts" ADD COLUMN "offered_group_id" uuid;
--> statement-breakpoint
ALTER TABLE "oncall_shifts" ADD CONSTRAINT "oncall_shifts_offered_group_id_groups_id_fk" FOREIGN KEY ("offered_group_id") REFERENCES "public"."groups"("id") ON DELETE set null ON UPDATE no action;
