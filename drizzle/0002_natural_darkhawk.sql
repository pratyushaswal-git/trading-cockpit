ALTER TABLE "trades" ADD COLUMN "strategy" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "strategies" jsonb DEFAULT '[]'::jsonb NOT NULL;