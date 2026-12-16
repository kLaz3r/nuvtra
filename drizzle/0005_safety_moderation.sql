CREATE TYPE "public"."moderation_status" AS ENUM('visible', 'pending', 'hidden', 'removed');--> statement-breakpoint
CREATE TYPE "public"."report_status" AS ENUM('open', 'reviewed', 'dismissed');--> statement-breakpoint
CREATE TYPE "public"."report_target_type" AS ENUM('POST', 'COMMENT', 'USER');--> statement-breakpoint
CREATE TABLE "nuvtra_block" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"blocker_id" varchar(256) NOT NULL,
	"blocked_id" varchar(256) NOT NULL,
	"created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "nuvtra_block_id_unique" UNIQUE("id"),
	CONSTRAINT "nuvtra_block_no_self_check" CHECK ("nuvtra_block"."blocker_id" <> "nuvtra_block"."blocked_id")
);
--> statement-breakpoint
CREATE TABLE "nuvtra_report" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"reporter_id" varchar(256) NOT NULL,
	"target_type" "report_target_type" NOT NULL,
	"target_id" varchar(256) NOT NULL,
	"reason" varchar(100) NOT NULL,
	"details" text,
	"status" "report_status" DEFAULT 'open' NOT NULL,
	"created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "nuvtra_report_id_unique" UNIQUE("id"),
	CONSTRAINT "nuvtra_report_reason_length_check" CHECK (char_length("nuvtra_report"."reason") BETWEEN 1 AND 100),
	CONSTRAINT "nuvtra_report_details_length_check" CHECK ("nuvtra_report"."details" IS NULL OR char_length("nuvtra_report"."details") <= 1000)
);
--> statement-breakpoint
ALTER TABLE "nuvtra_comment" ADD COLUMN "moderation_status" "moderation_status" DEFAULT 'visible' NOT NULL;--> statement-breakpoint
ALTER TABLE "nuvtra_post" ADD COLUMN "moderation_status" "moderation_status" DEFAULT 'visible' NOT NULL;--> statement-breakpoint
ALTER TABLE "nuvtra_post" ADD COLUMN "deleted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "nuvtra_user" ADD COLUMN "is_private" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "nuvtra_user" ADD COLUMN "deleted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "nuvtra_block" ADD CONSTRAINT "nuvtra_block_blocker_id_nuvtra_user_id_fk" FOREIGN KEY ("blocker_id") REFERENCES "public"."nuvtra_user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "nuvtra_block" ADD CONSTRAINT "nuvtra_block_blocked_id_nuvtra_user_id_fk" FOREIGN KEY ("blocked_id") REFERENCES "public"."nuvtra_user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "nuvtra_report" ADD CONSTRAINT "nuvtra_report_reporter_id_nuvtra_user_id_fk" FOREIGN KEY ("reporter_id") REFERENCES "public"."nuvtra_user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "nuvtra_block_blocker_blocked_unique" ON "nuvtra_block" USING btree ("blocker_id","blocked_id");--> statement-breakpoint
CREATE INDEX "nuvtra_block_blocker_id_idx" ON "nuvtra_block" USING btree ("blocker_id");--> statement-breakpoint
CREATE INDEX "nuvtra_block_blocked_id_idx" ON "nuvtra_block" USING btree ("blocked_id");--> statement-breakpoint
CREATE UNIQUE INDEX "nuvtra_report_reporter_target_unique" ON "nuvtra_report" USING btree ("reporter_id","target_type","target_id");--> statement-breakpoint
CREATE INDEX "nuvtra_report_target_idx" ON "nuvtra_report" USING btree ("target_type","target_id");--> statement-breakpoint
CREATE INDEX "nuvtra_report_status_idx" ON "nuvtra_report" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "nuvtra_comment_moderation_idx" ON "nuvtra_comment" USING btree ("moderation_status","post_id");--> statement-breakpoint
CREATE INDEX "nuvtra_post_moderation_idx" ON "nuvtra_post" USING btree ("moderation_status","deleted_at");--> statement-breakpoint
ALTER TABLE "nuvtra_collection" ADD CONSTRAINT "nuvtra_collection_name_length_check" CHECK (char_length("nuvtra_collection"."name") BETWEEN 1 AND 100);--> statement-breakpoint
ALTER TABLE "nuvtra_comment" ADD CONSTRAINT "nuvtra_comment_content_length_check" CHECK (char_length("nuvtra_comment"."content") BETWEEN 1 AND 1000);--> statement-breakpoint
ALTER TABLE "nuvtra_message" ADD CONSTRAINT "nuvtra_message_content_length_check" CHECK (char_length("nuvtra_message"."content") BETWEEN 1 AND 2000);--> statement-breakpoint
ALTER TABLE "nuvtra_post" ADD CONSTRAINT "nuvtra_post_content_length_check" CHECK (char_length("nuvtra_post"."content") BETWEEN 1 AND 5000);--> statement-breakpoint
ALTER TABLE "nuvtra_post" ADD CONSTRAINT "nuvtra_post_media_limit_check" CHECK (cardinality("nuvtra_post"."media_urls") <= 4);--> statement-breakpoint
ALTER TABLE "nuvtra_story" ADD CONSTRAINT "nuvtra_story_caption_length_check" CHECK ("nuvtra_story"."caption" IS NULL OR char_length("nuvtra_story"."caption") <= 300);--> statement-breakpoint
ALTER TABLE "nuvtra_user" ADD CONSTRAINT "nuvtra_user_username_length_check" CHECK (char_length("nuvtra_user"."username") BETWEEN 1 AND 256);--> statement-breakpoint
ALTER TABLE "nuvtra_user" ADD CONSTRAINT "nuvtra_user_email_length_check" CHECK (char_length("nuvtra_user"."email") BETWEEN 3 AND 256);--> statement-breakpoint
ALTER TABLE "nuvtra_user" ADD CONSTRAINT "nuvtra_user_bio_length_check" CHECK ("nuvtra_user"."bio" IS NULL OR char_length("nuvtra_user"."bio") <= 500);--> statement-breakpoint
ALTER TABLE "nuvtra_user" ADD CONSTRAINT "nuvtra_user_location_length_check" CHECK ("nuvtra_user"."location" IS NULL OR char_length("nuvtra_user"."location") <= 256);