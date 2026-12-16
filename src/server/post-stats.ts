import { and, count, eq, inArray } from "drizzle-orm";
import { db } from "~/server/db";
import { comments } from "~/server/db/schema";

export async function getVisibleCommentCounts(postIds: string[]) {
  if (postIds.length === 0) return new Map<string, number>();
  const rows = await db
    .select({ postId: comments.postId, value: count() })
    .from(comments)
    .where(
      and(
        inArray(comments.postId, postIds),
        eq(comments.moderationStatus, "visible"),
      ),
    )
    .groupBy(comments.postId);
  return new Map(rows.map((row) => [row.postId, Number(row.value)]));
}
