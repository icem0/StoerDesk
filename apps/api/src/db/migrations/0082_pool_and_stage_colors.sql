-- The colours of the domain stand where the domain is set up (WP-M50-04,
-- WP-M50-05): a readiness pool and a workflow stage carry an optional
-- `#rrggbb` colour. NULL keeps the neutral look.
ALTER TABLE "oncall_pools" ADD COLUMN "color" text;--> statement-breakpoint
ALTER TABLE "oncall_pools" ADD CONSTRAINT "oncall_pools_color_check" CHECK ("color" IS NULL OR "color" ~ '^#[0-9a-fA-F]{6}$');--> statement-breakpoint
ALTER TABLE "escalation_stages" ADD COLUMN "color" text;--> statement-breakpoint
ALTER TABLE "escalation_stages" ADD CONSTRAINT "escalation_stages_color_check" CHECK ("color" IS NULL OR "color" ~ '^#[0-9a-fA-F]{6}$');
