CREATE TABLE IF NOT EXISTS "trades" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"instrument" text NOT NULL,
	"direction" text NOT NULL,
	"setup" text[] DEFAULT '{}'::text[] NOT NULL,
	"timeframe" text,
	"entry" numeric NOT NULL,
	"stop_loss" numeric,
	"take_profit" numeric,
	"risk_pct" numeric,
	"planned_rr" numeric,
	"emotion" text,
	"session" text,
	"checklist" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"gate_passed" boolean DEFAULT false NOT NULL,
	"rule_break" boolean DEFAULT false NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"exit_price" numeric,
	"realized_r" numeric,
	"screenshot_url" text,
	"notes" text,
	"followed_plan" boolean,
	"mistake_tags" text[] DEFAULT '{}'::text[],
	"lesson" text,
	"reviewed_at" timestamp with time zone,
	"opened_at" timestamp with time zone DEFAULT now() NOT NULL,
	"closed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"telegram_id" bigint NOT NULL,
	"username" text,
	"first_name" text,
	"timezone" text DEFAULT 'Asia/Kolkata' NOT NULL,
	"max_risk_pct" numeric DEFAULT '1' NOT NULL,
	"review_hour" smallint DEFAULT 21 NOT NULL,
	"weekly_day" smallint DEFAULT 0 NOT NULL,
	"weekly_hour" smallint DEFAULT 20 NOT NULL,
	"checklist_rules" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"mistake_tags" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"last_nightly_ping_on" date,
	"last_weekly_ping_on" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_telegram_id_unique" UNIQUE("telegram_id")
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "trades" ADD CONSTRAINT "trades_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "trades_user_opened_idx" ON "trades" USING btree ("user_id","opened_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "trades_user_unreviewed_idx" ON "trades" USING btree ("user_id") WHERE "trades"."reviewed_at" is null and "trades"."status" <> 'open';