import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { createNotification } from "~/lib/notifications";
import { db } from "~/server/db";
import { follows } from "~/server/db/schema";
import { getUserFromRequest } from "~/server/session";

type Follow = {
  followingId: string;
};

export async function POST(req: Request) {
  try {
    const currentUser = await getUserFromRequest(req);
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const followerId = currentUser.id;
    const { followingId } = (await req.json()) as Follow;

    // Validate input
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

    // Check if follow relationship already exists
    const existingFollow = await db
      .select()
      .from(follows)
      .where(
        and(
          eq(follows.followerId, followerId),
          eq(follows.followingId, followingId),
        ),
      );

    if (existingFollow.length > 0) {
      console.log("Already following this user");
      return NextResponse.json(
        { error: "Already following this user" },
        { status: 400 },
      );
    }

    // Create new follow relationship
    const newFollow = await db
      .insert(follows)
      .values({
        followerId,
        followingId,
      })
      .returning();

    // Create notification for the user being followed
    const follower = await db.query.users.findFirst({
      where: (users, { eq }) => eq(users.id, followerId),
    });

    await createNotification({
      type: "FOLLOW",
      userId: followingId,
      createdById: followerId,
      message: `${follower?.username} a început să te urmărească`,
    });

    return NextResponse.json(
      { message: "Follow successful", follow: newFollow[0] },
      { status: 201 },
    );
  } catch {
    return new Response(
      JSON.stringify({ error: "Failed to create follow relationship" }),
      {
        status: 500,
      },
    );
  }
}
