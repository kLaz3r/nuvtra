import { and, count, eq, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "~/server/db";
import { follows, users } from "~/server/db/schema";
import { isBlockedBetween } from "~/server/blocks";
import { getUserFromRequest } from "~/server/session";
import { publicUserColumns, toPublicUser } from "~/server/users";

export async function POST(request: Request) {
  try {
    const currentUser = await getUserFromRequest(request);
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      userId?: string;
    };
    const userId = body.userId ?? currentUser.id;
    if (!userId) {
      return NextResponse.json(
        { error: "User ID is required" },
        { status: 400 },
      );
    }

    if (userId === currentUser.id) {
      const [user, followerRows, followingRows] = await Promise.all([
        db.query.users.findFirst({
          where: and(eq(users.id, currentUser.id), isNull(users.deletedAt)),
          columns: {
            ...publicUserColumns,
            nameChangedAt: true,
            updatedAt: true,
          },
        }),
        db
          .select({ value: count() })
          .from(follows)
          .where(eq(follows.followingId, currentUser.id)),
        db
          .select({ value: count() })
          .from(follows)
          .where(eq(follows.followerId, currentUser.id)),
      ]);
      if (!user) {
        return NextResponse.json({ error: "User not found" }, { status: 404 });
      }
      return NextResponse.json({
        ...user,
        followerCount: Number(followerRows[0]?.value ?? 0),
        followingCount: Number(followingRows[0]?.value ?? 0),
      });
    }

    if (await isBlockedBetween(currentUser.id, userId)) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }
    const user = await db.query.users.findFirst({
      where: and(eq(users.id, userId), isNull(users.deletedAt)),
      columns: publicUserColumns,
    });
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }
    return NextResponse.json(toPublicUser(user));
  } catch (error) {
    console.error("Error fetching user:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
