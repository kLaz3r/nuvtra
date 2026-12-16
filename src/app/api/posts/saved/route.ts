import { and, desc, eq, inArray, isNull, lt, notInArray, or } from "drizzle-orm";
import { NextResponse } from "next/server";
import { decodeCursor, encodeCursor, parseLimit } from "~/lib/cursor";
import { db } from "~/server/db";
import { posts, savedPosts } from "~/server/db/schema";
import {
  getLikeSummaries,
  getVisibleCommentCounts,
  withPostMeta,
} from "~/server/post-stats";
import { getUserFromRequest } from "~/server/session";
import { publicUserColumns } from "~/server/users";
import { getHiddenAuthorIds } from "~/server/visibility";

type SavedCursor = { timestamp?: unknown; id?: unknown };

export async function GET(request: Request) {
  try {
    const currentUser = await getUserFromRequest(request);
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { searchParams } = new URL(request.url);
    const limit = parseLimit(searchParams.get("limit"), 10, 30);
    const cursor = decodeCursor<SavedCursor>(searchParams.get("cursor"));

    const conditions = [eq(savedPosts.userId, currentUser.id)];
    if (cursor) {
      if (
        typeof cursor.timestamp !== "string" ||
        typeof cursor.id !== "string"
      ) {
        return NextResponse.json({ error: "Invalid cursor" }, { status: 400 });
      }
      const cursorDate = new Date(cursor.timestamp);
      if (Number.isNaN(cursorDate.getTime())) {
        return NextResponse.json({ error: "Invalid cursor" }, { status: 400 });
      }
      conditions.push(
        or(
          lt(savedPosts.createdAt, cursorDate),
          and(
            eq(savedPosts.createdAt, cursorDate),
            lt(savedPosts.id, cursor.id),
          ),
        )!,
      );
    }

    const savedRows = await db
      .select({
        id: savedPosts.id,
        postId: savedPosts.postId,
        createdAt: savedPosts.createdAt,
      })
      .from(savedPosts)
      .where(and(...conditions))
      .orderBy(desc(savedPosts.createdAt), desc(savedPosts.id))
      .limit(limit + 1);

    const hasMore = savedRows.length > limit;
    const pageSaved = hasMore ? savedRows.slice(0, limit) : savedRows;
    if (pageSaved.length === 0) {
      return NextResponse.json({ posts: [], nextCursor: null });
    }
    const hiddenAuthorIds = await getHiddenAuthorIds(currentUser.id);
    const postConditions = [
      inArray(
        posts.id,
        pageSaved.map((row) => row.postId),
      ),
      eq(posts.status, "published"),
      eq(posts.moderationStatus, "visible"),
      isNull(posts.deletedAt),
    ];
    if (hiddenAuthorIds.length > 0) {
      postConditions.push(notInArray(posts.authorId, hiddenAuthorIds));
    }

    const fullPosts = await db.query.posts.findMany({
      where: and(...postConditions),
      with: {
        author: { columns: publicUserColumns },
      },
    });
    const postIds = fullPosts.map((post) => post.id);
    const [commentCounts, likeSummaries] = await Promise.all([
      getVisibleCommentCounts(postIds),
      getLikeSummaries(postIds, currentUser.id),
    ]);
    const postById = new Map(fullPosts.map((post) => [post.id, post]));
    const orderedPosts = pageSaved
      .map((row) => postById.get(row.postId))
      .filter((post): post is NonNullable<typeof post> => Boolean(post))
      .map((post) =>
        withPostMeta(post, {
          saved: true,
          suggested: false,
          commentsCount: commentCounts.get(post.id) ?? 0,
          likeSummary: likeSummaries.get(post.id),
        }),
      );

    const last = pageSaved[pageSaved.length - 1];
    const nextCursor =
      hasMore && last
        ? encodeCursor({
            timestamp: last.createdAt.toISOString(),
            id: last.id,
          })
        : null;

    return NextResponse.json({ posts: orderedPosts, nextCursor });
  } catch (error) {
    console.error("Error fetching saved posts:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
