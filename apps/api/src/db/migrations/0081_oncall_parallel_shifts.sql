-- Parallel shifts in one pool (WP-M53-09, `specs/04-oncall.md` §4a.3): the
-- office plans two technicians of the same hours in one pool. The key
-- `(pool_id, starts_at)` allowed one shift per start only — the generator
-- skipped the second block and the single create failed. The slot numbers the
-- equal shifts of a pool; the generator stays idempotent on the new key.
ALTER TABLE "oncall_shifts" ADD COLUMN "slot" smallint DEFAULT 0 NOT NULL;
--> statement-breakpoint
DROP INDEX IF EXISTS "oncall_shifts_pool_id_starts_at_key";
--> statement-breakpoint
CREATE UNIQUE INDEX "oncall_shifts_pool_id_starts_at_ends_at_slot_key" ON "oncall_shifts" USING btree ("pool_id", "starts_at", "ends_at", "slot");
