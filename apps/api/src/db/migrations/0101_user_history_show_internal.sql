-- The switch „Intern“ above the history of the ticket view (WP-M64-01): each
-- user decides whether the internal entries are shown, and the choice follows
-- the account from device to device. Existing accounts keep seeing them.

ALTER TABLE "users" ADD COLUMN "history_show_internal" boolean DEFAULT true NOT NULL;
