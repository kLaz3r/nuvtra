import { and, desc, eq, lt, or } from "drizzle-orm";
import { NextResponse } from "next/server";
import { decodeCursor, encodeCursor, parseLimit } from "~/lib/cursor";
import { db } from "~/server/db";
import { posts } from "~/server/db/schema";
import { getUserFromRequest } from "~/server/session";

type PostCursor = { timestamp?: unknown; id?: unknown };

export async function GET(request: Request) {
  try {
    const currentUser = await getUserFromRequest(request);
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const limit = parseLimit(searchParams.get("limit"), 10, 30);
    const cursor = decodeCursor<PostCursor>(searchParams.get("cursor"));

    let where;
    if (cursor) {
      if (typeof cursor.timestamp !== "string" || typeof cursor.id !== "string") {
        return NextResponse.json({ error: "Invalid cursor" }, { status: 400 });
      }
      const cursorDate = new Date(cursor.timestamp);
      if (Number.isNaN(cursorDate.getTime())) {
        return NextResponse.json({ error: "Invalid cursor" }, { status: 400 });
      }
      where = or(
        lt(posts.timestamp, cursorDate),
        and(eq(posts.timestamp, cursorDate), lt(posts.id, cursor.id)),
      );
    }

    const rows = await db.query.posts.findMany({
      where,
      with: {
        author: true,
        comments: {
          with: {
            author: {
              columns: {
                id: true,
                username: true,
                avatar: true,
                location: true,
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
    const last = page[page.length - 1];
    const nextCursor =
      hasMore && last
        ? encodeCursor({ timestamp: last.timestamp.toISOString(), id: last.id })
        : null;

    return NextResponse.json({ posts: page, nextCursor });
  } catch (error) {
    console.error("Error fetching posts:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
