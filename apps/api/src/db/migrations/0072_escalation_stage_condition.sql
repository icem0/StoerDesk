-- The display condition of a workflow stage (WP-M50-01): the ticket view offers
-- the button of a stage only while this condition holds for the ticket. The
-- empty condition `{ "all": [] }` always holds, so every installed stage keeps
-- its button.
ALTER TABLE "escalation_stages" ADD COLUMN "condition" jsonb DEFAULT '{"all":[]}'::jsonb NOT NULL;
