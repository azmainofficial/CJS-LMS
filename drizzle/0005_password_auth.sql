ALTER TABLE "users" ADD COLUMN "password_hash" text;--> statement-breakpoint
ALTER TABLE "allowlist_entries" ADD COLUMN "password_hash" text;