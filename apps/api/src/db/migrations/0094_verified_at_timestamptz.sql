-- `notification_accounts.verified_at` was created as `timestamp` without a zone
-- (migration 0060) while the schema reads it as `timestamptz` (WP-M60-05). The
-- API writes every value as a UTC instant, so the stored wall-clock time is UTC;
-- read back in a process that runs in Europe/Berlin it came out one or two hours
-- early. The column becomes `timestamptz` and keeps the instant it meant.
ALTER TABLE "notification_accounts" ALTER COLUMN "verified_at" TYPE timestamp with time zone USING "verified_at" AT TIME ZONE 'UTC';
