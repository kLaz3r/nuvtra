import { and, desc, eq, lt, or } from "drizzle-orm";
import { NextResponse } from "next/server";
import { decodeCursor, encodeCursor, parseLimit } from "~/lib/cursor";
import { db } from "~/server/db";
import { comments, posts } from "~/server/db/schema";
import { getUserFromRequest } from "~/server/session";
import { canViewAuthorContent } from "~/server/visibility";

type CommentCursor = { timestamp?: unknown; id?: unknown };

export async function GET(request: Request) {
  try {
    const currentUser = await getUserFromRequest(request);
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const postId = searchParams.get("postId");
    if (!postId) {
      return NextResponse.json(
        { error: "Post ID is required" },
        { status: 400 },
      );
    }

    const post = await db.query.posts.findFirst({
      where: and(eq(posts.id, postId), eq(posts.status, "published")),
      columns: { id: true, authorId: true },
    });
    if (
      !post ||
      !(await canViewAuthorContent(currentUser.id, post.authorId))
    ) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }

    const limit = parseLimit(searchParams.get("limit"), 20, 50);
    const cursor = decodeCursor<CommentCursor>(searchParams.get("cursor"));

    const conditions = [
      eq(comments.postId, postId),
      eq(comments.moderationStatus, "visible"),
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
      conditions.push(
        or(
          lt(comments.timestamp, cursorDate),
          and(
            eq(comments.timestamp, cursorDate),
            lt(comments.id, cursor.id),
          ),
        )!,
      );
    }

    const rows = await db.query.comments.findMany({
      where: and(...conditions),
      with: {
        author: {
          columns: {
            id: true,
            name: true,
            username: true,
            avatar: true,
            location: true,
          },
        },
      },
      orderBy: [desc(comments.timestamp), desc(comments.id)],
      limit: limit + 1,
    });

    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const last = page[page.length - 1];
    const nextCursor =
      hasMore && last
        ? encodeCursor({
            timestamp: last.timestamp.toISOString(),
            id: last.id,
          })
        : null;

    return NextResponse.json({ comments: page, nextCursor });
  } catch (error) {
    console.error("Error fetching comments:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
