import { and, count, eq, inArray } from "drizzle-orm";
import { db } from "~/server/db";
import { comments, likes } from "~/server/db/schema";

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

export type LikeSummary = {
  likesCount: number;
  likedByMe: boolean;
};

export async function getLikeSummaries(
  postIds: string[],
  viewerId?: string | null,
): Promise<Map<string, LikeSummary>> {
  const result = new Map<string, LikeSummary>();
  if (postIds.length === 0) return result;

  const [countRows, myLikes] = await Promise.all([
    db
      .select({ postId: likes.postId, value: count() })
      .from(likes)
      .where(inArray(likes.postId, postIds))
      .groupBy(likes.postId),
    viewerId
      ? db
          .select({ postId: likes.postId })
          .from(likes)
          .where(
            and(eq(likes.userId, viewerId), inArray(likes.postId, postIds)),
          )
      : Promise.resolve([]),
  ]);

  const countByPost = new Map(
    countRows.map((row) => [row.postId, Number(row.value)]),
  );
  const likedSet = new Set(myLikes.map((row) => row.postId));
  for (const postId of postIds) {
    result.set(postId, {
      likesCount: countByPost.get(postId) ?? 0,
      likedByMe: likedSet.has(postId),
    });
  }
  return result;
}

/**
 * Shape a database post row for API responses without exposing full user rows.
 */
export function withPostMeta<
  T extends {
    id: string;
    likes?: unknown;
  },
>(post: T, meta: {
  saved: boolean;
  suggested: boolean;
  commentsCount: number;
  likeSummary?: LikeSummary;
}) {
  const result = {
    ...post,
    saved: meta.saved,
    suggested: meta.suggested,
    commentsCount: meta.commentsCount,
    likesCount: meta.likeSummary?.likesCount ?? 0,
    likedByMe: meta.likeSummary?.likedByMe ?? false,
  };
  delete (result as { likes?: unknown }).likes;
  // Keep internal moderation/scheduling fields out of public post DTOs.
  delete (result as { deletedAt?: unknown }).deletedAt;
  delete (result as { moderationStatus?: unknown }).moderationStatus;
  delete (result as { status?: unknown }).status;
  delete (result as { scheduledAt?: unknown }).scheduledAt;
  return result;
}
