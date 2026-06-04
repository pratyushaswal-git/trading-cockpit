CREATE TABLE IF NOT EXISTS "system_health" (
  "key" text PRIMARY KEY NOT NULL,
  "last_cron_at" timestamp with time zone,
  "last_silence_alert_at" timestamp with time zone,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
INSERT INTO "system_health" ("key") VALUES ('cron') ON CONFLICT DO NOTHING;
