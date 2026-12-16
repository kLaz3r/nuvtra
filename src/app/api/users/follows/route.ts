import { and, desc, eq, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "~/server/db";
import { follows, users } from "~/server/db/schema";
import { getUserFromRequest } from "~/server/session";

export async function GET(request: Request) {
  try {
    const currentUser = await getUserFromRequest(request);
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("userId") ?? currentUser.id;
    const type = searchParams.get("type");
    if (type !== "followers" && type !== "following") {
      return NextResponse.json({ error: "Invalid list type" }, { status: 400 });
    }

    const target = await db.query.users.findFirst({
      where: and(eq(users.id, userId), isNull(users.deletedAt)),
      columns: { id: true, isPrivate: true },
    });
    if (!target) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    if (target.isPrivate && target.id !== currentUser.id) {
      const isFollowing = await db.query.follows.findFirst({
        where: and(
          eq(follows.followerId, currentUser.id),
          eq(follows.followingId, target.id),
        ),
        columns: { id: true },
      });
      if (!isFollowing) {
        return NextResponse.json({ users: [] });
      }
    }

    const isFollowers = type === "followers";
    const rows = await db
      .select({
        id: users.id,
        name: users.name,
        username: users.username,
        avatar: users.avatar,
        location: users.location,
      })
      .from(follows)
      .innerJoin(
        users,
        isFollowers
          ? eq(follows.followerId, users.id)
          : eq(follows.followingId, users.id),
      )
      .where(
        and(
          isFollowers
            ? eq(follows.followingId, userId)
            : eq(follows.followerId, userId),
          isNull(users.deletedAt),
        ),
      )
      .orderBy(desc(follows.timestamp));

    return NextResponse.json({ users: rows });
  } catch (error) {
    console.error("Error fetching follow list:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
