CREATE TABLE "mission_schedules" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"batch_id" uuid NOT NULL,
	"mission_id" uuid NOT NULL,
	"unlock_at" timestamp with time zone NOT NULL,
	"created_by" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "mission_schedules" ADD CONSTRAINT "mission_schedules_batch_id_batches_id_fk" FOREIGN KEY ("batch_id") REFERENCES "public"."batches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mission_schedules" ADD CONSTRAINT "mission_schedules_mission_id_missions_id_fk" FOREIGN KEY ("mission_id") REFERENCES "public"."missions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mission_schedules" ADD CONSTRAINT "mission_schedules_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "mission_schedules_batch_mission_uq" ON "mission_schedules" USING btree ("batch_id","mission_id");--> statement-breakpoint
CREATE INDEX "mission_schedules_unlock_at_idx" ON "mission_schedules" USING btree ("batch_id","unlock_at");