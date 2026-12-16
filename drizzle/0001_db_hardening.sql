CREATE INDEX "nuvtra_comment_post_id_idx" ON "nuvtra_comment" USING btree ("post_id");--> statement-breakpoint
CREATE INDEX "nuvtra_comment_timestamp_idx" ON "nuvtra_comment" USING btree ("timestamp");--> statement-breakpoint
CREATE INDEX "nuvtra_comment_post_timestamp_id_idx" ON "nuvtra_comment" USING btree ("post_id","timestamp","id");--> statement-breakpoint
CREATE INDEX "nuvtra_comment_author_id_idx" ON "nuvtra_comment" USING btree ("author_id");--> statement-breakpoint
CREATE UNIQUE INDEX "nuvtra_follow_follower_following_unique" ON "nuvtra_follow" USING btree ("follower_id","following_id");--> statement-breakpoint
CREATE INDEX "nuvtra_follow_follower_id_idx" ON "nuvtra_follow" USING btree ("follower_id");--> statement-breakpoint
CREATE INDEX "nuvtra_follow_following_id_idx" ON "nuvtra_follow" USING btree ("following_id");--> statement-breakpoint
CREATE UNIQUE INDEX "nuvtra_like_user_post_unique" ON "nuvtra_like" USING btree ("user_id","post_id");--> statement-breakpoint
CREATE INDEX "nuvtra_like_post_id_idx" ON "nuvtra_like" USING btree ("post_id");--> statement-breakpoint
CREATE INDEX "nuvtra_like_user_id_idx" ON "nuvtra_like" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "nuvtra_notification_user_id_idx" ON "nuvtra_notification" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "nuvtra_notification_user_unread_idx" ON "nuvtra_notification" USING btree ("user_id","is_read","timestamp");--> statement-breakpoint
CREATE UNIQUE INDEX "nuvtra_notification_follow_unique" ON "nuvtra_notification" USING btree ("user_id","created_by_id") WHERE "nuvtra_notification"."type" = 'FOLLOW';--> statement-breakpoint
CREATE UNIQUE INDEX "nuvtra_notification_like_unique" ON "nuvtra_notification" USING btree ("user_id","created_by_id","post_id") WHERE "nuvtra_notification"."type" = 'LIKE';--> statement-breakpoint
CREATE INDEX "nuvtra_post_author_id_idx" ON "nuvtra_post" USING btree ("author_id");--> statement-breakpoint
CREATE INDEX "nuvtra_post_timestamp_idx" ON "nuvtra_post" USING btree ("timestamp");--> statement-breakpoint
CREATE INDEX "nuvtra_post_timestamp_id_idx" ON "nuvtra_post" USING btree ("timestamp","id");--> statement-breakpoint
CREATE INDEX "nuvtra_session_user_id_idx" ON "nuvtra_session" USING btree ("user_id");--> statement-breakpoint
ALTER TABLE "nuvtra_follow" ADD CONSTRAINT "nuvtra_follow_no_self_check" CHECK ("nuvtra_follow"."follower_id" <> "nuvtra_follow"."following_id");