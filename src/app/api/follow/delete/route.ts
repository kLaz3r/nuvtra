import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "~/server/db";
import { follows, notifications, users } from "~/server/db/schema";
import { invalidateProfileCache } from "~/server/profiles";
import { enforceRateLimit } from "~/server/rate-limit";
import { getUserFromRequest } from "~/server/session";

export async function POST(req: Request) {
  try {
    const currentUser = await getUserFromRequest(req);
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const limited = await enforceRateLimit({
      request: req,
      scope: "follows:delete",
      identifier: currentUser.id,
      limit: 60,
      windowSeconds: 600,
    });
    if (limited) return limited;

    const { followingId } = await req.json() as { followingId?: string };
    const followerId = currentUser.id;

    if (!followingId) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 },
      );
    }

    const target = await db.query.users.findFirst({
      where: eq(users.id, followingId),
      columns: { username: true },
    });

    await db
      .delete(follows)
      .where(
        and(
          eq(follows.followerId, followerId),
          eq(follows.followingId, followingId),
        ),
      );

    await db
      .delete(notifications)
      .where(
        and(
          eq(notifications.type, "FOLLOW"),
          eq(notifications.createdById, followerId),
          eq(notifications.userId, followingId),
        ),
      );

    invalidateProfileCache(
      followerId,
      currentUser.username,
      followingId,
      target?.username,
    );
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting follow:", error);
    return NextResponse.json(
      { error: "Failed to delete follow relationship" },
      { status: 500 },
    );
  }
}
