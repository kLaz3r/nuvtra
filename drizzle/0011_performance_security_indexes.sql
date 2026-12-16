CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX IF NOT EXISTS "nuvtra_post_scheduled_idx"
  ON "nuvtra_post" ("status", "scheduled_at")
  WHERE "status" = 'scheduled';

CREATE INDEX IF NOT EXISTS "nuvtra_post_hashtags_gin_idx"
  ON "nuvtra_post" USING GIN ("hashtags");

CREATE INDEX IF NOT EXISTS "nuvtra_user_username_trgm_idx"
  ON "nuvtra_user" USING GIN ("username" gin_trgm_ops);

CREATE INDEX IF NOT EXISTS "nuvtra_user_name_trgm_idx"
  ON "nuvtra_user" USING GIN ("name" gin_trgm_ops);

CREATE INDEX IF NOT EXISTS "nuvtra_user_bio_trgm_idx"
  ON "nuvtra_user" USING GIN ("bio" gin_trgm_ops);

CREATE INDEX IF NOT EXISTS "nuvtra_post_content_trgm_idx"
  ON "nuvtra_post" USING GIN ("content" gin_trgm_ops);

CREATE INDEX IF NOT EXISTS "nuvtra_message_recipient_sender_created_idx"
  ON "nuvtra_message" ("recipient_id", "sender_id", "created_at");
