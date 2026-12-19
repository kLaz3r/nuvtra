import { NextResponse } from "next/server";
import { createNotification } from "~/lib/notifications";
import { db } from "~/server/db";
import { follows } from "~/server/db/schema";
import { isBlockedBetween } from "~/server/blocks";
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
      scope: "follows:create",
      identifier: currentUser.id,
      limit: 60,
      windowSeconds: 600,
    });
    if (limited) return limited;

    const followerId = currentUser.id;
    const { followingId } = (await req.json()) as { followingId?: string };

    if (!followingId) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 },
      );
    }
    if (followerId === followingId) {
      return NextResponse.json(
        { error: "Cannot follow yourself" },
        { status: 400 },
      );
    }
    if (await isBlockedBetween(followerId, followingId)) {
      return NextResponse.json(
        { error: "Following is unavailable between these accounts" },
        { status: 403 },
      );
    }

    const targetUser = await db.query.users.findFirst({
      where: (users, { and, eq, isNull }) =>
        and(eq(users.id, followingId), isNull(users.deletedAt)),
      columns: { id: true, username: true },
    });
    if (!targetUser) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const inserted = await db
      .insert(follows)
      .values({ followerId, followingId })
      .onConflictDoNothing()
      .returning();

    if (inserted.length === 0) {
      return NextResponse.json({ success: true, duplicate: true });
    }

    invalidateProfileCache(
      followerId,
      currentUser.username,
      followingId,
      targetUser.username,
    );
    await createNotification({
      type: "FOLLOW",
      userId: followingId,
      createdById: followerId,
      message: `${currentUser.name?.trim() || currentUser.username} a început să te urmărească`,
    });

    return NextResponse.json({ success: true, follow: inserted[0] }, { status: 201 });
  } catch (error) {
    console.error("Error creating follow:", error);
    return NextResponse.json(
      { error: "Failed to create follow relationship" },
      { status: 500 },
    );
  }
}
