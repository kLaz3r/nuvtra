import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "~/server/db";
import { likes, notifications } from "~/server/db/schema";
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
      scope: "likes:delete",
      identifier: currentUser.id,
      limit: 120,
      windowSeconds: 600,
    });
    if (limited) return limited;

    const body = (await req.json()) as { postId?: string };
    const postId = body.postId;
    const userId = currentUser.id;

    if (!postId) {
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 },
      );
    }

    await db
      .delete(likes)
      .where(and(eq(likes.userId, userId), eq(likes.postId, postId)));

    await db
      .delete(notifications)
      .where(
        and(
          eq(notifications.type, "LIKE"),
          eq(notifications.createdById, userId),
          eq(notifications.postId, postId),
        ),
      );

    invalidateProfileCache();
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting like:", error);
    return NextResponse.json(
      { error: "Failed to delete like" },
      { status: 500 },
    );
  }
}
