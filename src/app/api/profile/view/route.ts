import { and, eq, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "~/server/db";
import { follows, profileViews, users } from "~/server/db/schema";
import { isBlockedBetween } from "~/server/blocks";
import { enforceRateLimit } from "~/server/rate-limit";
import { getUserFromRequest } from "~/server/session";

export async function POST(request: Request) {
  try {
    const currentUser = await getUserFromRequest(request);
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const limited = await enforceRateLimit({
      request,
      scope: "profiles:view",
      identifier: currentUser.id,
      limit: 300,
      windowSeconds: 600,
    });
    if (limited) return limited;

    const { userId } = (await request.json()) as { userId?: string };
    if (!userId) {
      return NextResponse.json(
        { error: "User ID is required" },
        { status: 400 },
      );
    }
    if (userId === currentUser.id) {
      return NextResponse.json({ tracked: false });
    }
    const target = await db.query.users.findFirst({
      where: and(eq(users.id, userId), isNull(users.deletedAt)),
      columns: { id: true, isPrivate: true },
    });
    if (!target) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }
    if (await isBlockedBetween(currentUser.id, userId)) {
      return NextResponse.json({ tracked: false });
    }
    if (target.isPrivate) {
      const follow = await db.query.follows.findFirst({
        where: and(
          eq(follows.followerId, currentUser.id),
          eq(follows.followingId, userId),
        ),
        columns: { id: true },
      });
      if (!follow) {
        return NextResponse.json({ tracked: false });
      }
    }
    await db
      .insert(profileViews)
      .values({ profileUserId: userId, viewerId: currentUser.id })
      .onConflictDoNothing();
    return NextResponse.json({ tracked: true });
  } catch (error) {
    console.error("Error tracking profile view:", error);
    return NextResponse.json(
      { error: "Failed to track profile view" },
      { status: 500 },
    );
  }
}
