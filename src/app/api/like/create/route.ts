import { NextResponse } from "next/server";
import { createNotification } from "~/lib/notifications";
import { db } from "~/server/db";
import { likes } from "~/server/db/schema";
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

    const post = await db.query.posts.findFirst({
      where: (posts, { and, eq, isNull }) =>
        and(
          eq(posts.id, postId),
          eq(posts.status, "published"),
          eq(posts.moderationStatus, "visible"),
          isNull(posts.deletedAt),
        ),
      with: {
        author: true,
      },
    });

    if (!post) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }

    const inserted = await db
      .insert(likes)
      .values({ userId, postId })
      .onConflictDoNothing()
      .returning();

    if (inserted.length === 0) {
      return NextResponse.json({ success: true, duplicate: true });
    }

    if (post.author.id !== userId) {
      await createNotification({
        type: "LIKE",
        userId: post.author.id,
        createdById: userId,
        message: `${currentUser.name?.trim() || currentUser.username} a apreciat postarea ta`,
        postId: postId,
      });
    }

    return NextResponse.json({ success: true, like: inserted[0] });
  } catch (error) {
    console.error("Error creating like:", error);
    return NextResponse.json(
      { error: "Failed to create like" },
      { status: 500 },
    );
  }
}
