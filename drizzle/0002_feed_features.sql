CREATE TABLE "nuvtra_saved_post" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" varchar(256) NOT NULL,
	"post_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
	CONSTRAINT "nuvtra_saved_post_id_unique" UNIQUE("id")
);
--> statement-breakpoint
ALTER TABLE "nuvtra_post" ADD COLUMN "hashtags" text[] DEFAULT ARRAY[]::text[] NOT NULL;--> statement-breakpoint
UPDATE "nuvtra_post" SET "hashtags" = COALESCE(
  ARRAY(
    SELECT DISTINCT lower(match[1])
    FROM regexp_matches("content", '#([[:alnum:]_]+)', 'g') AS match
  ),
  ARRAY[]::text[]
);--> statement-breakpoint
ALTER TABLE "nuvtra_saved_post" ADD CONSTRAINT "nuvtra_saved_post_user_id_nuvtra_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."nuvtra_user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "nuvtra_saved_post" ADD CONSTRAINT "nuvtra_saved_post_post_id_nuvtra_post_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."nuvtra_post"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "nuvtra_saved_post_user_post_unique" ON "nuvtra_saved_post" USING btree ("user_id","post_id");--> statement-breakpoint
CREATE INDEX "nuvtra_saved_post_user_id_idx" ON "nuvtra_saved_post" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "nuvtra_saved_post_post_id_idx" ON "nuvtra_saved_post" USING btree ("post_id");