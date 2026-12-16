-- The symbol of a workflow stage (owner 2026-12-16): the stage
-- carries the kebab-case name of a Lucide icon; the buttons of the stage in
-- the ticket view begin with it. NULL is a stage without a symbol.

ALTER TABLE "escalation_stages" ADD COLUMN IF NOT EXISTS "icon" text;
