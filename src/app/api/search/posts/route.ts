import { and, desc, eq, ilike, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { decodeCursor, encodeCursor, parseLimit } from "~/lib/cursor";
import { db } from "~/server/db";
import { posts, savedPosts, users } from "~/server/db/schema";
import {
  getLikeSummaries,
  getVisibleCommentCounts,
  withPostMeta,
} from "~/server/post-stats";
import { enforceRateLimit } from "~/server/rate-limit";
import { getUserFromRequest } from "~/server/session";
import { publicUserColumns } from "~/server/users";
import { getAuthorVisibilityFilter } from "~/server/visibility";

type PostCursor = { timestamp?: unknown; id?: unknown };

function escapeLike(value: string) {
  return value.replace(/[\\%_]/g, "\\$&");
}

export async function GET(request: Request) {
  try {
    const currentUser = await getUserFromRequest(request);
    const viewerId = currentUser?.id ?? null;
    const limited = await enforceRateLimit({
      request,
      scope: "search:posts",
      identifier: viewerId ?? undefined,
      limit: 120,
      windowSeconds: 600,
    });
    if (limited) return limited;
    const { searchParams } = new URL(request.url);
    const searchQuery = (searchParams.get("searchQuery") ?? "").trim();
    if (!searchQuery) {
      return NextResponse.json({ posts: [], nextCursor: null });
    }

    const limit = parseLimit(searchParams.get("limit"), 20, 50);
    const cursor = decodeCursor<PostCursor>(searchParams.get("cursor"));
    const pattern = `%${escapeLike(searchQuery)}%`;

    const filters = [
      eq(posts.status, "published"),
      eq(posts.moderationStatus, "visible"),
      isNull(posts.deletedAt),
      or(
        ilike(posts.content, pattern),
        sql`EXISTS (
          SELECT 1 FROM ${users}
            WHERE ${users}.id = ${posts.authorId}
              AND ${users}.username ILIKE ${pattern}
        )`,
      )!,
      getAuthorVisibilityFilter(viewerId, posts.authorId),
    ];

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
      filters.push(
        or(
          lt(posts.timestamp, cursorDate),
          and(
            eq(posts.timestamp, cursorDate),
            lt(posts.id, cursor.id),
          ),
        )!,
      );
    }

    const rows = await db.query.posts.findMany({
      where: and(...filters),
      with: {
        author: { columns: publicUserColumns },
      },
      orderBy: [desc(posts.timestamp), desc(posts.id)],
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
    const pageWithMeta = page.map((post) =>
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
        ? encodeCursor({ timestamp: last.timestamp.toISOString(), id: last.id })
        : null;

    return NextResponse.json({ posts: pageWithMeta, nextCursor });
  } catch (error) {
    console.error("Error fetching search results:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
