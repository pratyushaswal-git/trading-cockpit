-- Drop the bot-ping scheduler infra (Batch O).
-- Removes scheduler-only columns on `users` and the `system_health` singleton
-- that tracked silent-scheduler recovery. `timezone` is retained as a generic
-- user attribute even though nothing reads it any more.
ALTER TABLE "users" DROP COLUMN IF EXISTS "review_hour";--> statement-breakpoint
ALTER TABLE "users" DROP COLUMN IF EXISTS "weekly_day";--> statement-breakpoint
ALTER TABLE "users" DROP COLUMN IF EXISTS "weekly_hour";--> statement-breakpoint
ALTER TABLE "users" DROP COLUMN IF EXISTS "last_nightly_ping_on";--> statement-breakpoint
ALTER TABLE "users" DROP COLUMN IF EXISTS "last_weekly_ping_on";--> statement-breakpoint
DROP TABLE IF EXISTS "system_health";
