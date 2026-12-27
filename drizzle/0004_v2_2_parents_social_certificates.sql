CREATE TYPE "public"."mini_activity_kind" AS ENUM('matching', 'sequencing', 'label_picture');--> statement-breakpoint
CREATE TYPE "public"."reaction_sticker" AS ENUM('clap', 'rocket', 'bulb', 'robot', 'star', 'fire', 'trophy', 'heart');--> statement-breakpoint
CREATE TABLE "rate_limits" (
	"key" text PRIMARY KEY NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	"window_start" timestamp with time zone NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "rate_limits_count_check" CHECK ("rate_limits"."count" >= 0)
);
--> statement-breakpoint
CREATE TABLE "certificates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"course_id" uuid NOT NULL,
	"serial" text NOT NULL,
	"issued_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "certificates_serial_format_check" CHECK ("certificates"."serial" ~ '^CRJ-[0-9]{4}-[A-Z0-9]{6}$')
);
--> statement-breakpoint
CREATE TABLE "parent_report_links" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"batch_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"created_by" uuid,
	"expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "parent_report_links_token_hash_len_check" CHECK (char_length("parent_report_links"."token_hash") = 64),
	CONSTRAINT "parent_report_links_expiry_check" CHECK ("parent_report_links"."expires_at" > "parent_report_links"."created_at")
);
--> statement-breakpoint
CREATE TABLE "batch_settings" (
	"batch_id" uuid PRIMARY KEY NOT NULL,
	"leaderboard_enabled" boolean DEFAULT false NOT NULL,
	"reactions_enabled" boolean DEFAULT true NOT NULL,
	"updated_by" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "student_reactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"batch_id" uuid NOT NULL,
	"from_student_id" uuid NOT NULL,
	"to_student_id" uuid NOT NULL,
	"mission_id" uuid NOT NULL,
	"sticker" "reaction_sticker" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "student_reactions_not_self_check" CHECK ("student_reactions"."from_student_id" <> "student_reactions"."to_student_id")
);
--> statement-breakpoint
CREATE TABLE "team_goals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"batch_id" uuid NOT NULL,
	"title_en" text NOT NULL,
	"title_bn" text NOT NULL,
	"target_chapters" integer NOT NULL,
	"completed_at" timestamp with time zone,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "team_goals_target_check" CHECK ("team_goals"."target_chapters" between 1 and 1000),
	CONSTRAINT "team_goals_title_len_check" CHECK (char_length("team_goals"."title_en") between 1 and 160 and char_length("team_goals"."title_bn") between 1 and 160)
);
--> statement-breakpoint
CREATE TABLE "mini_activities" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"mission_id" uuid NOT NULL,
	"kind" "mini_activity_kind" NOT NULL,
	"title_en" text NOT NULL,
	"title_bn" text NOT NULL,
	"payload" jsonb NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "mini_activities_title_len_check" CHECK (char_length("mini_activities"."title_en") between 1 and 160 and char_length("mini_activities"."title_bn") between 1 and 160),
	CONSTRAINT "mini_activities_position_check" CHECK ("mini_activities"."position" >= 0)
);
--> statement-breakpoint
CREATE TABLE "mini_activity_attempts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"activity_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"passed" boolean DEFAULT false NOT NULL,
	"attempts_count" integer DEFAULT 0 NOT NULL,
	"completed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "mini_activity_attempts_count_check" CHECK ("mini_activity_attempts"."attempts_count" >= 0)
);
--> statement-breakpoint
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_student_id_users_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "certificates" ADD CONSTRAINT "certificates_course_id_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."courses"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "parent_report_links" ADD CONSTRAINT "parent_report_links_student_id_users_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "parent_report_links" ADD CONSTRAINT "parent_report_links_batch_id_batches_id_fk" FOREIGN KEY ("batch_id") REFERENCES "public"."batches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "parent_report_links" ADD CONSTRAINT "parent_report_links_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "batch_settings" ADD CONSTRAINT "batch_settings_batch_id_batches_id_fk" FOREIGN KEY ("batch_id") REFERENCES "public"."batches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "batch_settings" ADD CONSTRAINT "batch_settings_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_reactions" ADD CONSTRAINT "student_reactions_batch_id_batches_id_fk" FOREIGN KEY ("batch_id") REFERENCES "public"."batches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_reactions" ADD CONSTRAINT "student_reactions_from_student_id_users_id_fk" FOREIGN KEY ("from_student_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_reactions" ADD CONSTRAINT "student_reactions_to_student_id_users_id_fk" FOREIGN KEY ("to_student_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_reactions" ADD CONSTRAINT "student_reactions_mission_id_missions_id_fk" FOREIGN KEY ("mission_id") REFERENCES "public"."missions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "team_goals" ADD CONSTRAINT "team_goals_batch_id_batches_id_fk" FOREIGN KEY ("batch_id") REFERENCES "public"."batches"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "team_goals" ADD CONSTRAINT "team_goals_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mini_activities" ADD CONSTRAINT "mini_activities_mission_id_missions_id_fk" FOREIGN KEY ("mission_id") REFERENCES "public"."missions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mini_activity_attempts" ADD CONSTRAINT "mini_activity_attempts_activity_id_mini_activities_id_fk" FOREIGN KEY ("activity_id") REFERENCES "public"."mini_activities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mini_activity_attempts" ADD CONSTRAINT "mini_activity_attempts_student_id_users_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "rate_limits_expires_idx" ON "rate_limits" USING btree ("expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "certificates_student_course_uq" ON "certificates" USING btree ("student_id","course_id");--> statement-breakpoint
CREATE UNIQUE INDEX "certificates_serial_uq" ON "certificates" USING btree ("serial");--> statement-breakpoint
CREATE INDEX "certificates_course_idx" ON "certificates" USING btree ("course_id");--> statement-breakpoint
CREATE UNIQUE INDEX "parent_report_links_token_hash_uq" ON "parent_report_links" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "parent_report_links_student_batch_idx" ON "parent_report_links" USING btree ("student_id","batch_id");--> statement-breakpoint
CREATE UNIQUE INDEX "student_reactions_from_to_mission_uq" ON "student_reactions" USING btree ("from_student_id","to_student_id","mission_id");--> statement-breakpoint
CREATE INDEX "student_reactions_batch_created_idx" ON "student_reactions" USING btree ("batch_id","created_at");--> statement-breakpoint
CREATE INDEX "student_reactions_to_idx" ON "student_reactions" USING btree ("to_student_id","mission_id");--> statement-breakpoint
CREATE INDEX "team_goals_batch_created_idx" ON "team_goals" USING btree ("batch_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "mini_activities_mission_uq" ON "mini_activities" USING btree ("mission_id");--> statement-breakpoint
CREATE UNIQUE INDEX "mini_activity_attempts_activity_student_uq" ON "mini_activity_attempts" USING btree ("activity_id","student_id");--> statement-breakpoint
CREATE INDEX "mini_activity_attempts_student_idx" ON "mini_activity_attempts" USING btree ("student_id");--> statement-breakpoint
CREATE INDEX "xp_events_created_idx" ON "xp_events" USING btree ("created_at");