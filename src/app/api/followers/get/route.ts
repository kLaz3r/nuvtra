import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "~/server/db";
import { follows } from "~/server/db/schema";
import { isBlockedBetween } from "~/server/blocks";
import { getUserFromRequest } from "~/server/session";

export async function POST(request: Request) {
  try {
    const currentUser = await getUserFromRequest(request);
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    // Get userId from URL parameters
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

    if (userId !== currentUser.id && (await isBlockedBetween(currentUser.id, userId))) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Query the database for the user's followers
    const followers = await db
      .select()
      .from(follows)
      .where(eq(follows.followingId, userId))
      .execute();

    if (followers.length === 0) {
      return NextResponse.json(
        { error: "User has no followers" },
        { status: 404 },
      );
    }

    return NextResponse.json(followers, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    console.error("Error fetching followers:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
