-- The colour of a workflow stage (WP-M54-05) is removed (WP-M66-05): the
-- colours belong to the statuses (WP-M66-01). A stage is no status; its colour
-- only tinted the history entries of the stage.

ALTER TABLE "escalation_stages" DROP COLUMN IF EXISTS "color";
