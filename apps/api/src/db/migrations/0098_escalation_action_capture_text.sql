-- The action „Text erfassen“ (WP-M63-02, `specs/07-escalation.md` §7.5,
-- ADR-0087): the action `capture_text` asks the office for a text when a
-- workflow stage is entered and writes the value into the history. The name of
-- the field lives in the `config` jsonb (`{ names, required, internal }`), so
-- no column is added and no installed action row becomes invalid — the CHECK
-- of the action types only learns the new type.

ALTER TABLE "escalation_actions" DROP CONSTRAINT "escalation_actions_type_check";
--> statement-breakpoint
ALTER TABLE "escalation_actions" ADD CONSTRAINT "escalation_actions_type_check" CHECK ("type" IN ('notify','webhook','history','status_change','offer','assign','notify_reporter','readiness_note','capture_text'));
