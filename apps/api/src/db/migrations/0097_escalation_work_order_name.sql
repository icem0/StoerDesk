-- The stage of the work order names the action of its button (WP-M63-01,
-- `specs/07-escalation.md` §7.10): the ticket view shows one button per
-- reachable stage and the button carries the name of the stage. The name of
-- the work order therefore reads as the action the office takes —
-- „Auftrag anlegen“ and not „Auftrag angelegt“.
--
-- An installed stage that still carries the former default is renamed. A stage
-- the office renamed keeps its name — the administration owns the names
-- (§7.11).

UPDATE "escalation_stages"
SET "names" = '{"de": "Auftrag anlegen", "en": "Create work order"}'::jsonb
WHERE "key" = 'work_order'
  AND "names" = '{"de": "Auftrag angelegt", "en": "Work order created"}'::jsonb;
