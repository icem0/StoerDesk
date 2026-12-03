-- The mobile number of a user (ADR-0078, `specs/04-oncall.md` §4a.11.2): the
-- parties of overlapping readiness shifts reach each other. The user writes it
-- in his own settings; the readiness names it to the roles that read the
-- names of the technicians.
ALTER TABLE "users" ADD COLUMN "mobile_phone" text;
--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_mobile_phone_check" CHECK ("users"."mobile_phone" IS NULL OR "users"."mobile_phone" ~ '^[0-9+()/ -]{3,32}$');
