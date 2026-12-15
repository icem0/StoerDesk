-- The public write paths of the API share one brake (ADR-0081, `specs/19-customer-portal.md`
-- §19.12): the attempts of the routes of the customer portal are counted over the
-- same append-only throttle rows as the attempts of the report path. A report has
-- no address and a registration has no QR token, so both dimensions become nullable,
-- and the account dimension carries the SHA-256 hex of the normalised address —
-- the rows never hold an address, a name or any other contact value.
ALTER TABLE "report_throttle" ALTER COLUMN "qr_token" DROP NOT NULL;
--> statement-breakpoint
ALTER TABLE "report_throttle" ADD COLUMN "account" text;
--> statement-breakpoint
CREATE INDEX "report_throttle_account_created_at_idx" ON "report_throttle" USING btree ("account","created_at");
