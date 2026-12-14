-- The wake of the outbox (WP-M60-06): every statement that inserts into
-- `outbox` notifies the channel `outbox_pending`, and the API drains right away
-- instead of at the next minute of its schedule. One notification per statement,
-- so a burst of rows wakes the drain once; the payload stays empty because the
-- drain claims the rows itself.
CREATE OR REPLACE FUNCTION "outbox_notify_pending"() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_notify('outbox_pending', '');
  RETURN NULL;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER "outbox_notify_pending"
AFTER INSERT ON "outbox"
FOR EACH STATEMENT EXECUTE FUNCTION "outbox_notify_pending"();
