ALTER TYPE "public"."notification_type" ADD VALUE 'MENTION';--> statement-breakpoint
CREATE TABLE "nuvtra_collection_post" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"collection_id" uuid NOT NULL,
	"post_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "nuvtra_collection_post_id_unique" UNIQUE("id")
);
--> statement-breakpoint
CREATE TABLE "nuvtra_collection" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" varchar(256) NOT NULL,
	"name" varchar(100) NOT NULL,
	"created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "nuvtra_collection_id_unique" UNIQUE("id")
);
--> statement-breakpoint
CREATE TABLE "nuvtra_message" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"sender_id" varchar(256) NOT NULL,
	"recipient_id" varchar(256) NOT NULL,
	"content" text NOT NULL,
	"read_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "nuvtra_message_id_unique" UNIQUE("id")
);
--> statement-breakpoint
CREATE TABLE "nuvtra_story" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"author_id" varchar(256) NOT NULL,
	"image_url" varchar(512) NOT NULL,
	"caption" text,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "nuvtra_story_id_unique" UNIQUE("id")
);
--> statement-breakpoint
ALTER TABLE "nuvtra_comment" ADD COLUMN "mentions" text[] DEFAULT ARRAY[]::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "nuvtra_post" ADD COLUMN "mentions" text[] DEFAULT ARRAY[]::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "nuvtra_user" ADD COLUMN "verified" boolean DEFAULT false NOT NULL;--> statement-breakpoint
UPDATE "nuvtra_post" SET "mentions" = COALESCE(ARRAY(SELECT DISTINCT lower(match[1]) FROM regexp_matches("content", '@([[:alnum:]_]+)', 'g') AS match), ARRAY[]::text[]);--> statement-breakpoint
UPDATE "nuvtra_comment" SET "mentions" = COALESCE(ARRAY(SELECT DISTINCT lower(match[1]) FROM regexp_matches("content", '@([[:alnum:]_]+)', 'g') AS match), ARRAY[]::text[]);--> statement-breakpoint
ALTER TABLE "nuvtra_collection_post" ADD CONSTRAINT "nuvtra_collection_post_collection_id_nuvtra_collection_id_fk" FOREIGN KEY ("collection_id") REFERENCES "public"."nuvtra_collection"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "nuvtra_collection_post" ADD CONSTRAINT "nuvtra_collection_post_post_id_nuvtra_post_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."nuvtra_post"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "nuvtra_collection" ADD CONSTRAINT "nuvtra_collection_user_id_nuvtra_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."nuvtra_user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "nuvtra_message" ADD CONSTRAINT "nuvtra_message_sender_id_nuvtra_user_id_fk" FOREIGN KEY ("sender_id") REFERENCES "public"."nuvtra_user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "nuvtra_message" ADD CONSTRAINT "nuvtra_message_recipient_id_nuvtra_user_id_fk" FOREIGN KEY ("recipient_id") REFERENCES "public"."nuvtra_user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "nuvtra_story" ADD CONSTRAINT "nuvtra_story_author_id_nuvtra_user_id_fk" FOREIGN KEY ("author_id") REFERENCES "public"."nuvtra_user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "nuvtra_collection_post_collection_post_unique" ON "nuvtra_collection_post" USING btree ("collection_id","post_id");--> statement-breakpoint
CREATE INDEX "nuvtra_collection_post_collection_id_idx" ON "nuvtra_collection_post" USING btree ("collection_id","created_at");--> statement-breakpoint
CREATE INDEX "nuvtra_collection_post_post_id_idx" ON "nuvtra_collection_post" USING btree ("post_id");--> statement-breakpoint
CREATE UNIQUE INDEX "nuvtra_collection_user_name_unique" ON "nuvtra_collection" USING btree ("user_id","name");--> statement-breakpoint
CREATE INDEX "nuvtra_collection_user_id_idx" ON "nuvtra_collection" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "nuvtra_message_sender_recipient_idx" ON "nuvtra_message" USING btree ("sender_id","recipient_id","created_at");--> statement-breakpoint
CREATE INDEX "nuvtra_message_recipient_unread_idx" ON "nuvtra_message" USING btree ("recipient_id","read_at");--> statement-breakpoint
CREATE INDEX "nuvtra_story_author_id_idx" ON "nuvtra_story" USING btree ("author_id");--> statement-breakpoint
CREATE INDEX "nuvtra_story_expires_at_idx" ON "nuvtra_story" USING btree ("expires_at");