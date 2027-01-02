ALTER TABLE "audit_entries" ADD COLUMN "previous_hash" varchar(64);--> statement-breakpoint
ALTER TABLE "audit_entries" ADD COLUMN "integrity_hash" varchar(64);