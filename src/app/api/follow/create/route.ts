import { NextResponse } from "next/server";
import { createNotification } from "~/lib/notifications";
import { db } from "~/server/db";
import { follows } from "~/server/db/schema";
import { getUserFromRequest } from "~/server/session";

export async function POST(req: Request) {
  try {
    const currentUser = await getUserFromRequest(req);
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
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

    const targetUser = await db.query.users.findFirst({
      where: (users, { eq }) => eq(users.id, followingId),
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
