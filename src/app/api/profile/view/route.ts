import { NextResponse } from "next/server";
import { db } from "~/server/db";
import { profileViews } from "~/server/db/schema";
import { getUserFromRequest } from "~/server/session";

export async function POST(request: Request) {
  try {
    const currentUser = await getUserFromRequest(request);
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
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
      where: (users, { eq }) => eq(users.id, userId),
    });
    if (!target) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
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
