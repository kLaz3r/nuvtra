CREATE TYPE "public"."post_status" AS ENUM('published', 'draft', 'scheduled');--> statement-breakpoint
CREATE TABLE "nuvtra_post_view" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"post_id" uuid NOT NULL,
	"viewer_id" varchar(256) NOT NULL,
	"created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "nuvtra_post_view_id_unique" UNIQUE("id")
);
--> statement-breakpoint
CREATE TABLE "nuvtra_profile_view" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"profile_user_id" varchar(256) NOT NULL,
	"viewer_id" varchar(256) NOT NULL,
	"created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "nuvtra_profile_view_id_unique" UNIQUE("id")
);
--> statement-breakpoint
ALTER TABLE "nuvtra_post" ADD COLUMN "media_urls" text[] DEFAULT ARRAY[]::text[] NOT NULL;--> statement-breakpoint
UPDATE "nuvtra_post" SET "media_urls" = ARRAY["image_url"] WHERE "image_url" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "nuvtra_post" ADD COLUMN "pinned" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "nuvtra_post" ADD COLUMN "status" "post_status" DEFAULT 'published' NOT NULL;--> statement-breakpoint
ALTER TABLE "nuvtra_post" ADD COLUMN "scheduled_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "nuvtra_post_view" ADD CONSTRAINT "nuvtra_post_view_post_id_nuvtra_post_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."nuvtra_post"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "nuvtra_post_view" ADD CONSTRAINT "nuvtra_post_view_viewer_id_nuvtra_user_id_fk" FOREIGN KEY ("viewer_id") REFERENCES "public"."nuvtra_user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "nuvtra_profile_view" ADD CONSTRAINT "nuvtra_profile_view_profile_user_id_nuvtra_user_id_fk" FOREIGN KEY ("profile_user_id") REFERENCES "public"."nuvtra_user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "nuvtra_profile_view" ADD CONSTRAINT "nuvtra_profile_view_viewer_id_nuvtra_user_id_fk" FOREIGN KEY ("viewer_id") REFERENCES "public"."nuvtra_user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "nuvtra_post_view_post_viewer_unique" ON "nuvtra_post_view" USING btree ("post_id","viewer_id");--> statement-breakpoint
CREATE INDEX "nuvtra_post_view_post_id_idx" ON "nuvtra_post_view" USING btree ("post_id");--> statement-breakpoint
CREATE INDEX "nuvtra_post_view_viewer_id_idx" ON "nuvtra_post_view" USING btree ("viewer_id");--> statement-breakpoint
CREATE UNIQUE INDEX "nuvtra_profile_view_profile_viewer_unique" ON "nuvtra_profile_view" USING btree ("profile_user_id","viewer_id");--> statement-breakpoint
CREATE INDEX "nuvtra_profile_view_profile_user_id_idx" ON "nuvtra_profile_view" USING btree ("profile_user_id","created_at");