import { and, asc, eq, gt, ilike, isNull, notInArray, or } from "drizzle-orm";
import { NextResponse } from "next/server";
import { decodeCursor, encodeCursor, parseLimit } from "~/lib/cursor";
import { db } from "~/server/db";
import { users } from "~/server/db/schema";
import { getBlockedUserIds } from "~/server/blocks";
import { getUserFromRequest } from "~/server/session";

type UserCursor = { username?: unknown; id?: unknown };

function escapeLike(value: string) {
  return value.replace(/[\\%_]/g, "\\$&");
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const searchQuery = (searchParams.get("searchQuery") ?? "").trim();
    if (!searchQuery) {
      return NextResponse.json({ users: [], nextCursor: null });
    }

    const limit = parseLimit(searchParams.get("limit"), 20, 50);
    const cursor = decodeCursor<UserCursor>(searchParams.get("cursor"));
    const pattern = `%${escapeLike(searchQuery)}%`;

    const filters = [
      isNull(users.deletedAt),
      or(
        ilike(users.username, pattern),
        ilike(users.name, pattern),
        ilike(users.bio, pattern),
      )!,
    ];
    const currentUser = await getUserFromRequest(request);
    if (currentUser) {
      const blockedIds = await getBlockedUserIds(currentUser.id);
      if (blockedIds.length > 0) {
        filters.push(notInArray(users.id, blockedIds));
      }
    }

    if (cursor) {
      if (
        typeof cursor.username !== "string" ||
        typeof cursor.id !== "string"
      ) {
        return NextResponse.json({ error: "Invalid cursor" }, { status: 400 });
      }
      filters.push(
        or(
          gt(users.username, cursor.username),
          and(
            eq(users.username, cursor.username),
            gt(users.id, cursor.id),
          ),
        )!,
      );
    }

    const rows = await db
      .select({
        id: users.id,
        name: users.name,
        username: users.username,
        email: users.email,
        bio: users.bio,
        avatar: users.avatar,
        verified: users.verified,
        createdAt: users.createdAt,
        location: users.location,
      })
      .from(users)
      .where(and(...filters))
      .orderBy(asc(users.username), asc(users.id))
      .limit(limit + 1);

    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const last = page[page.length - 1];
    const nextCursor =
      hasMore && last
        ? encodeCursor({ username: last.username, id: last.id })
        : null;

    return NextResponse.json({ users: page, nextCursor });
  } catch (error) {
    console.error("Error fetching user search results:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
