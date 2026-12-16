import { and, desc, eq, inArray, isNull, lt, or, type SQL } from "drizzle-orm";
import { decodeCursor, encodeCursor, parseLimit } from "~/lib/cursor";
import { db } from "~/server/db";
import { posts, savedPosts } from "~/server/db/schema";
import {
  getLikeSummaries,
  getVisibleCommentCounts,
  withPostMeta,
} from "~/server/post-stats";
import { publicUserColumns } from "~/server/users";

type ProfileCursor = {
  pinned?: unknown;
  timestamp?: unknown;
  id?: unknown;
};

export async function getProfilePosts({
  authorId,
  viewerId,
  limit: rawLimit,
  cursor: rawCursor,
}: {
  authorId: string;
  viewerId: string | null;
  limit?: number;
  cursor?: string | null;
}) {
  const limit = parseLimit(rawLimit ? String(rawLimit) : null, 20, 30);
  const cursor = decodeCursor<ProfileCursor>(rawCursor ?? null);

  let cursorDate: Date | null = null;
  let cursorPinned: boolean | null = null;
  if (cursor) {
    if (
      typeof cursor.timestamp !== "string" ||
      typeof cursor.id !== "string" ||
      (typeof cursor.pinned !== "boolean" && typeof cursor.pinned !== "string")
    ) {
      throw new Error("Invalid cursor");
    }
    cursorDate = new Date(cursor.timestamp);
    if (Number.isNaN(cursorDate.getTime())) throw new Error("Invalid cursor");
    cursorPinned =
      typeof cursor.pinned === "boolean"
        ? cursor.pinned
        : cursor.pinned === "true";
  }

  const conditions: SQL[] = [
    eq(posts.authorId, authorId),
    eq(posts.status, "published"),
    eq(posts.moderationStatus, "visible"),
    isNull(posts.deletedAt),
  ];
  if (cursor && cursorDate && typeof cursor.id === "string" && cursorPinned !== null) {
    conditions.push(
      or(
        cursorPinned
          ? eq(posts.pinned, false)
          : undefined,
        and(
          eq(posts.pinned, cursorPinned),
          or(
            lt(posts.timestamp, cursorDate),
            and(
              eq(posts.timestamp, cursorDate),
              lt(posts.id, cursor.id),
            ),
          ),
        ),
      )!,
    );
  }

  const rows = await db.query.posts.findMany({
    where: and(...conditions),
    with: {
      author: { columns: publicUserColumns },
    },
    orderBy: [desc(posts.pinned), desc(posts.timestamp), desc(posts.id)],
    limit: limit + 1,
  });

  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const pageIds = page.map((post) => post.id);

  const [commentCounts, likeSummaries, savedRows] = await Promise.all([
    getVisibleCommentCounts(pageIds),
    getLikeSummaries(pageIds, viewerId),
    viewerId && pageIds.length > 0
      ? db
          .select({ postId: savedPosts.postId })
          .from(savedPosts)
          .where(
            and(
              eq(savedPosts.userId, viewerId),
              inArray(savedPosts.postId, pageIds),
            ),
          )
      : Promise.resolve([]),
  ]);
  const savedIds = new Set(savedRows.map((row) => row.postId));

  const mapped = page.map((post) =>
    withPostMeta(post, {
      saved: savedIds.has(post.id),
      suggested: false,
      commentsCount: commentCounts.get(post.id) ?? 0,
      likeSummary: likeSummaries.get(post.id),
    }),
  );

  const last = page[page.length - 1];
  const nextCursor =
    hasMore && last
      ? encodeCursor({
          pinned: last.pinned,
          timestamp: last.timestamp.toISOString(),
          id: last.id,
        })
      : null;

  return { posts: mapped, nextCursor };
}
