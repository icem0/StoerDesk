-- Statuses are defined in one place, the status administration (WP-M68-01).
-- A `status_change` action of the workflow names a status, no longer a
-- workflow stage (`toStage`, WP-M52-02): the action takes the status the event
-- of its stage set. An action whose stage no workflow event reaches never did
-- anything and is removed.

UPDATE "escalation_actions" AS a
SET "config" = (a."config" - 'toStage') || jsonb_build_object('toStatus', m."status")
FROM (
	SELECT s."key", CASE s."reached_by"->>0
		WHEN 'review_started' THEN 'IN_REVIEW'
		WHEN 'work_order_set' THEN 'WORK_ORDER_CREATED'
		WHEN 'assigned' THEN 'ASSIGNED'
		WHEN 'offered' THEN 'OFFERED'
		WHEN 'claimed' THEN 'ASSIGNED'
		WHEN 'accepted' THEN 'ACCEPTED'
		WHEN 'declined' THEN 'WORK_ORDER_CREATED'
		WHEN 'acknowledged' THEN 'ACKNOWLEDGED'
		WHEN 'closed' THEN 'CLOSED'
		WHEN 'reopened' THEN 'NEW'
		WHEN 'uncancelled' THEN 'NEW'
		WHEN 'cancelled' THEN 'CANCELLED'
	END AS "status"
	FROM "escalation_stages" AS s
) AS m
WHERE a."type" = 'status_change'
	AND a."config" ? 'toStage'
	AND NOT (a."config" ? 'toStatus')
	AND m."key" = a."config"->>'toStage'
	AND m."status" IS NOT NULL;
--> statement-breakpoint
UPDATE "escalation_actions"
SET "config" = "config" - 'toStage'
WHERE "type" = 'status_change' AND "config" ? 'toStage' AND "config" ? 'toStatus';
--> statement-breakpoint
DELETE FROM "escalation_actions"
WHERE "type" = 'status_change' AND NOT ("config" ? 'toStatus');
