CREATE TABLE "devices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"device_identifier" varchar(128) NOT NULL,
	"secret_hash" varchar(64) NOT NULL,
	"switch_state" boolean DEFAULT false NOT NULL,
	"switch_updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"device_id" uuid NOT NULL,
	"event_identifier" varchar(128) NOT NULL,
	"sequence_number" bigint NOT NULL,
	"captured_at" timestamp with time zone NOT NULL,
	"payload" text NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "devices" ADD CONSTRAINT "devices_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "events" ADD CONSTRAINT "events_device_id_devices_id_fk" FOREIGN KEY ("device_id") REFERENCES "public"."devices"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "devices_identifier_unique" ON "devices" USING btree ("device_identifier");--> statement-breakpoint
CREATE INDEX "devices_user_id_idx" ON "devices" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "events_device_identifier_unique" ON "events" USING btree ("device_id","event_identifier");--> statement-breakpoint
CREATE UNIQUE INDEX "events_device_sequence_unique" ON "events" USING btree ("device_id","sequence_number");--> statement-breakpoint
CREATE INDEX "events_device_capture_time_idx" ON "events" USING btree ("device_id","captured_at","sequence_number");