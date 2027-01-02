CREATE TABLE "audit_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"action" varchar(32) NOT NULL,
	"result" varchar(16) NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	"counts" jsonb NOT NULL,
	CONSTRAINT "audit_entries_result_check" CHECK ("audit_entries"."result" in ('success', 'failure')),
	CONSTRAINT "audit_entries_action_check" CHECK ("audit_entries"."action" in ('export_requested', 'export_completed', 'export_failed', 'erasure_completed'))
);
--> statement-breakpoint
CREATE TABLE "export_jobs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"status" varchar(16) DEFAULT 'pending' NOT NULL,
	"requested_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone,
	"snapshot_at" timestamp with time zone,
	"artifact" jsonb,
	"failure_code" varchar(32),
	CONSTRAINT "export_jobs_status_check" CHECK ("export_jobs"."status" in ('pending', 'processing', 'completed', 'failed'))
);
--> statement-breakpoint
ALTER TABLE "audit_entries" ADD CONSTRAINT "audit_entries_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "export_jobs" ADD CONSTRAINT "export_jobs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "audit_entries_user_time_idx" ON "audit_entries" USING btree ("user_id","occurred_at");--> statement-breakpoint
CREATE INDEX "export_jobs_user_requested_idx" ON "export_jobs" USING btree ("user_id","requested_at");--> statement-breakpoint
CREATE INDEX "export_jobs_status_requested_idx" ON "export_jobs" USING btree ("status","requested_at");