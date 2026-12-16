import { and, desc, eq, ilike, isNull, lt, notInArray, or, sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { decodeCursor, encodeCursor, parseLimit } from "~/lib/cursor";
import { db } from "~/server/db";
import { posts, users } from "~/server/db/schema";
import { getBlockedUserIds } from "~/server/blocks";
import { getVisibleCommentCounts } from "~/server/post-stats";
import { publishDueScheduledPosts } from "~/server/publish-scheduled";
import { getUserFromRequest } from "~/server/session";

type PostCursor = { timestamp?: unknown; id?: unknown };

function escapeLike(value: string) {
  return value.replace(/[\\%_]/g, "\\$&");
}

export async function GET(request: Request) {
  try {
    await publishDueScheduledPosts();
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
    ];

    const currentUser = await getUserFromRequest(request);
    if (currentUser) {
      const blockedIds = await getBlockedUserIds(currentUser.id);
      if (blockedIds.length > 0) {
        filters.push(notInArray(posts.authorId, blockedIds));
      }
    }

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
        author: {
          columns: {
            id: true,
            name: true,
            username: true,
            email: true,
            bio: true,
            avatar: true,
            verified: true,
            createdAt: true,
            location: true,
          },
        },
        comments: {
          with: {
            author: {
              columns: {
                id: true,
                name: true,
                username: true,
                avatar: true,
                location: true,
                verified: true,
              },
            },
          },
        },
        likes: true,
      },
      orderBy: [desc(posts.timestamp), desc(posts.id)],
      limit: limit + 1,
    });

    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const commentCounts = await getVisibleCommentCounts(
      page.map((post) => post.id),
    );
    const pageWithCounts = page.map((post) => ({
      ...post,
      commentsCount: commentCounts.get(post.id) ?? 0,
    }));
    const last = page[page.length - 1];
    const nextCursor =
      hasMore && last
        ? encodeCursor({ timestamp: last.timestamp.toISOString(), id: last.id })
        : null;

    return NextResponse.json({ posts: pageWithCounts, nextCursor });
  } catch (error) {
    console.error("Error fetching search results:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
