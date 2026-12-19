import { and, desc, eq, isNull, lt, or } from "drizzle-orm";
import { NextResponse } from "next/server";
import { decodeCursor, encodeCursor, parseLimit } from "~/lib/cursor";
import { db } from "~/server/db";
import { follows, users } from "~/server/db/schema";
import { isBlockedBetween } from "~/server/blocks";
import { getUserFromRequest } from "~/server/session";

type FollowCursor = { timestamp?: unknown; id?: unknown };

export async function GET(request: Request) {
  try {
    const currentUser = await getUserFromRequest(request);
    const viewerId = currentUser?.id ?? null;
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("userId") ?? viewerId;
    if (!userId) {
      return NextResponse.json(
        { error: "User ID is required" },
        { status: 400 },
      );
    }
    const type = searchParams.get("type");
    if (type !== "followers" && type !== "following") {
      return NextResponse.json({ error: "Invalid list type" }, { status: 400 });
    }
    const limit = parseLimit(searchParams.get("limit"), 50, 100);
    const cursor = decodeCursor<FollowCursor>(searchParams.get("cursor"));

    const target = await db.query.users.findFirst({
      where: and(eq(users.id, userId), isNull(users.deletedAt)),
      columns: { id: true, isPrivate: true },
    });
    if (!target) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    if (
      viewerId &&
      target.id !== viewerId &&
      (await isBlockedBetween(viewerId, target.id))
    ) {
      return NextResponse.json({ users: [], nextCursor: null });
    }
    if (target.isPrivate && target.id !== viewerId) {
      const isFollowing = viewerId
        ? await db.query.follows.findFirst({
            where: and(
              eq(follows.followerId, viewerId),
              eq(follows.followingId, target.id),
            ),
            columns: { id: true },
          })
        : null;
      if (!isFollowing) {
        return NextResponse.json({ users: [], nextCursor: null });
      }
    }

    let cursorDate: Date | null = null;
    if (cursor) {
      if (
        typeof cursor.timestamp !== "string" ||
        typeof cursor.id !== "string"
      ) {
        return NextResponse.json({ error: "Invalid cursor" }, { status: 400 });
      }
      cursorDate = new Date(cursor.timestamp);
      if (Number.isNaN(cursorDate.getTime())) {
        return NextResponse.json({ error: "Invalid cursor" }, { status: 400 });
      }
    }

    const isFollowers = type === "followers";
    const conditions = [
      isFollowers
        ? eq(follows.followingId, userId)
        : eq(follows.followerId, userId),
      isNull(users.deletedAt),
    ];
    if (cursor && cursorDate && typeof cursor.id === "string") {
      conditions.push(
        or(
          lt(follows.timestamp, cursorDate),
          and(
            eq(follows.timestamp, cursorDate),
            lt(follows.id, cursor.id),
          ),
        )!,
      );
    }

    const rows = await db
      .select({
        id: users.id,
        name: users.name,
        username: users.username,
        avatar: users.avatar,
        location: users.location,
        followId: follows.id,
        followTimestamp: follows.timestamp,
      })
      .from(follows)
      .innerJoin(
        users,
        isFollowers
          ? eq(follows.followerId, users.id)
          : eq(follows.followingId, users.id),
      )
      .where(and(...conditions))
      .orderBy(desc(follows.timestamp), desc(follows.id))
      .limit(limit + 1);

    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const last = page[page.length - 1];
    const nextCursor =
      hasMore && last
        ? encodeCursor({
            timestamp: last.followTimestamp.toISOString(),
            id: last.followId,
          })
        : null;

    return NextResponse.json({
      users: page.map(({ followId: _followId, followTimestamp: _ts, ...user }) => user),
      nextCursor,
    });
  } catch (error) {
    console.error("Error fetching follow list:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
