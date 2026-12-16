import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "~/server/db";
import { likes, notifications } from "~/server/db/schema";
import { getUserFromRequest } from "~/server/session";

export async function POST(req: Request) {
  try {
    const currentUser = await getUserFromRequest(req);
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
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

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Failed to delete like:", error);
    return NextResponse.json(
      { error: "Failed to delete like" },
      { status: 500 },
    );
  }
}
