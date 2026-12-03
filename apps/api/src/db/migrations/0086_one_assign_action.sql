-- One action „Zuweisen“ (WP-M52-05, `specs/07-escalation.md` §7.14): the action
-- `offer` („Anbieten“) and the action `assign` („Zuweisen“) are one action.
-- Every technician of the target is asked, the first who accepts is the
-- technician of the ticket; a technician always has to accept, so the flag
-- `acceptance` of the former `assign` action is gone.
UPDATE "escalation_actions"
SET "type" = 'assign',
    "config" = "config" - 'acceptance'
WHERE "type" IN ('offer', 'assign');
--> statement-breakpoint
-- The stage of the default workflow carries the name of the one action. A stage
-- the office has renamed keeps its names.
UPDATE "escalation_stages"
SET "names" = '{"de": "Zuweisen", "en": "Assign"}'::jsonb
WHERE "key" = 'assignment'
  AND "names" = '{"de": "Zuweisen oder Anbieten", "en": "Assign or offer"}'::jsonb;
