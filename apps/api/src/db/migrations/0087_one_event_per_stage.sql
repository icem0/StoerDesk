-- WP-M52-06: a stage reaches at most one workflow event. A stage that still
-- names several events keeps the first one; ticket events are not changed.
UPDATE escalation_stages
SET reached_by = jsonb_build_array(reached_by -> 0)
WHERE jsonb_typeof(reached_by) = 'array' AND jsonb_array_length(reached_by) > 1;
