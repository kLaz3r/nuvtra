DO $$ BEGIN
 CREATE TYPE "public"."notification_type" AS ENUM('LIKE', 'COMMENT', 'FOLLOW');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "nuvtra_account" (
	"id" varchar(256) PRIMARY KEY NOT NULL,
	"account_id" text NOT NULL,
	"provider_id" text NOT NULL,
	"user_id" varchar(256) NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_expires_at" timestamp with time zone,
	"refresh_token_expires_at" timestamp with time zone,
	"scope" text,
	"password" text,
	"created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "nuvtra_comment" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"content" text NOT NULL,
	"timestamp" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"post_id" uuid NOT NULL,
	"author_id" varchar(256) NOT NULL,
	CONSTRAINT "nuvtra_comment_id_unique" UNIQUE("id")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "nuvtra_follow" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"follower_id" varchar(256) NOT NULL,
	"following_id" varchar(256) NOT NULL,
	"timestamp" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "nuvtra_follow_id_unique" UNIQUE("id")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "nuvtra_like" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" varchar(256) NOT NULL,
	"post_id" uuid NOT NULL,
	CONSTRAINT "nuvtra_like_id_unique" UNIQUE("id")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "nuvtra_notification" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"type" "notification_type" NOT NULL,
	"message" text NOT NULL,
	"user_id" varchar(256) NOT NULL,
	"created_by_id" varchar(256) NOT NULL,
	"post_id" uuid,
	"is_read" boolean DEFAULT false NOT NULL,
	"timestamp" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "nuvtra_notification_id_unique" UNIQUE("id")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "nuvtra_post" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"content" text NOT NULL,
	"image_url" varchar(512),
	"timestamp" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"author_id" varchar(256) NOT NULL,
	CONSTRAINT "nuvtra_post_id_unique" UNIQUE("id")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "nuvtra_session" (
	"id" varchar(256) PRIMARY KEY NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"token" varchar(512) NOT NULL,
	"created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"ip_address" text,
	"user_agent" text,
	"user_id" varchar(256) NOT NULL,
	CONSTRAINT "nuvtra_session_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "nuvtra_user" (
	"id" varchar(256) PRIMARY KEY NOT NULL,
	"name" varchar(256) DEFAULT '' NOT NULL,
	"username" varchar(256) NOT NULL,
	"email" varchar(256) NOT NULL,
	"email_verified" boolean DEFAULT false NOT NULL,
	"image" varchar(512),
	"bio" text,
	"avatar" varchar(512),
	"created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"location" varchar(256),
	CONSTRAINT "nuvtra_user_id_unique" UNIQUE("id"),
	CONSTRAINT "nuvtra_user_username_unique" UNIQUE("username"),
	CONSTRAINT "nuvtra_user_email_unique" UNIQUE("email")
);
--> statement-breakpoint
-- Upgrade existing pre-auth user tables created before Better Auth was added.
ALTER TABLE "nuvtra_user" ADD COLUMN IF NOT EXISTS "name" varchar(256) DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE "nuvtra_user" ADD COLUMN IF NOT EXISTS "email_verified" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "nuvtra_user" ADD COLUMN IF NOT EXISTS "image" varchar(512);
--> statement-breakpoint
ALTER TABLE "nuvtra_user" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "nuvtra_verification" (
	"id" varchar(256) PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "nuvtra_account" ADD CONSTRAINT "nuvtra_account_user_id_nuvtra_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."nuvtra_user"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "nuvtra_comment" ADD CONSTRAINT "nuvtra_comment_post_id_nuvtra_post_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."nuvtra_post"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "nuvtra_comment" ADD CONSTRAINT "nuvtra_comment_author_id_nuvtra_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."nuvtra_user"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "nuvtra_follow" ADD CONSTRAINT "nuvtra_follow_follower_id_nuvtra_user_id_fk" FOREIGN KEY ("follower_id") REFERENCES "public"."nuvtra_user"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "nuvtra_follow" ADD CONSTRAINT "nuvtra_follow_following_id_nuvtra_user_id_fk" FOREIGN KEY ("following_id") REFERENCES "public"."nuvtra_user"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "nuvtra_like" ADD CONSTRAINT "nuvtra_like_user_id_nuvtra_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."nuvtra_user"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "nuvtra_like" ADD CONSTRAINT "nuvtra_like_post_id_nuvtra_post_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."nuvtra_post"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "nuvtra_notification" ADD CONSTRAINT "nuvtra_notification_user_id_nuvtra_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."nuvtra_user"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "nuvtra_notification" ADD CONSTRAINT "nuvtra_notification_created_by_id_nuvtra_user_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "public"."nuvtra_user"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "nuvtra_notification" ADD CONSTRAINT "nuvtra_notification_post_id_nuvtra_post_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."nuvtra_post"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "nuvtra_post" ADD CONSTRAINT "nuvtra_post_author_id_nuvtra_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."nuvtra_user"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "nuvtra_session" ADD CONSTRAINT "nuvtra_session_user_id_nuvtra_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."nuvtra_user"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
