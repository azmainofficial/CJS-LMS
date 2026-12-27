CREATE TYPE "public"."avatar_item_source" AS ENUM('purchase', 'gift', 'level');--> statement-breakpoint
CREATE TYPE "public"."coin_reason" AS ENUM('mission_approved', 'first_try_quiz', 'teacher_award', 'shop_purchase');--> statement-breakpoint
ALTER TYPE "public"."notification_type" ADD VALUE 'coins_awarded';--> statement-breakpoint
ALTER TYPE "public"."notification_type" ADD VALUE 'item_gifted';--> statement-breakpoint
ALTER TYPE "public"."xp_reason" ADD VALUE 'teacher_bonus';--> statement-breakpoint
CREATE TABLE "coin_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"amount" integer NOT NULL,
	"reason" "coin_reason" NOT NULL,
	"ref_id" text,
	"awarded_by" uuid,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "coin_events_nonzero_check" CHECK ("coin_events"."amount" <> 0)
);
--> statement-breakpoint
CREATE TABLE "student_avatar_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"item_id" text NOT NULL,
	"source" "avatar_item_source" DEFAULT 'purchase' NOT NULL,
	"awarded_by" uuid,
	"note" text,
	"acquired_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "system_settings" (
	"key" text PRIMARY KEY NOT NULL,
	"value" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"updated_by" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "coins" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "coin_events" ADD CONSTRAINT "coin_events_student_id_users_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "coin_events" ADD CONSTRAINT "coin_events_awarded_by_users_id_fk" FOREIGN KEY ("awarded_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_avatar_items" ADD CONSTRAINT "student_avatar_items_student_id_users_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_avatar_items" ADD CONSTRAINT "student_avatar_items_awarded_by_users_id_fk" FOREIGN KEY ("awarded_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "system_settings" ADD CONSTRAINT "system_settings_updated_by_users_id_fk" FOREIGN KEY ("updated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "coin_events_learning_once_uq" ON "coin_events" USING btree ("student_id","reason","ref_id") WHERE "coin_events"."ref_id" is not null and "coin_events"."reason" in ('mission_approved', 'first_try_quiz');--> statement-breakpoint
CREATE INDEX "coin_events_student_idx" ON "coin_events" USING btree ("student_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "student_avatar_items_once_uq" ON "student_avatar_items" USING btree ("student_id","item_id");--> statement-breakpoint
CREATE INDEX "student_avatar_items_student_idx" ON "student_avatar_items" USING btree ("student_id");--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_coins_nonneg_check" CHECK ("users"."coins" >= 0);