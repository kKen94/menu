CREATE TABLE "alarms" (
	"id" uuid PRIMARY KEY,
	"title" text NOT NULL,
	"body" text NOT NULL,
	"path" text NOT NULL,
	"rings_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "push_devices" (
	"endpoint" text PRIMARY KEY,
	"p256dh" text NOT NULL,
	"auth" text NOT NULL,
	"origin" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "push_keys" (
	"id" smallint PRIMARY KEY DEFAULT 1,
	"public_key" text NOT NULL,
	"private_key" text NOT NULL
);
