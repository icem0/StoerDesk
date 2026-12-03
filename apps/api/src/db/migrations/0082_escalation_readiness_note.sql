-- The readiness note (ADR-0079, WP-M53-11): the action „Bereitschaftslage
-- notieren“ writes the readiness of the moment as an internal comment into the
-- ticket history. The check of the action type gains it.
ALTER TABLE "escalation_actions" DROP CONSTRAINT "escalation_actions_type_check";
--> statement-breakpoint
ALTER TABLE "escalation_actions" ADD CONSTRAINT "escalation_actions_type_check" CHECK ("type" IN ('notify','webhook','history','status_change','offer','assign','notify_reporter','readiness_note'));
