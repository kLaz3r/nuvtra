import { and, eq, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "~/server/db";
import { toOwnPostDto } from "~/lib/post-mapper";
import { posts } from "~/server/db/schema";
import { getUserFromRequest } from "~/server/session";

export async function POST(request: Request) {
  try {
    const currentUser = await getUserFromRequest(request);
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { postId, pinned } = (await request.json()) as {
      postId?: string;
      pinned?: boolean;
    };
    if (!postId) {
      return NextResponse.json(
        { error: "Post ID is required" },
        { status: 400 },
      );
    }
    const existing = await db.query.posts.findFirst({
      where: and(
        eq(posts.id, postId),
        eq(posts.authorId, currentUser.id),
        isNull(posts.deletedAt),
      ),
    });
    if (!existing) {
      return NextResponse.json(
        { error: "Post not found or not owned by you" },
        { status: 404 },
      );
    }
    const nextPinned = pinned ?? !existing.pinned;
    if (nextPinned) {
      await db
        .update(posts)
        .set({ pinned: false })
        .where(eq(posts.authorId, currentUser.id));
    }
    const [updated] = await db
      .update(posts)
      .set({ pinned: nextPinned })
      .where(eq(posts.id, postId))
      .returning();
    return NextResponse.json({
      pinned: nextPinned,
      post: updated ? toOwnPostDto(updated) : null,
    });
  } catch (error) {
    console.error("Error pinning post:", error);
    return NextResponse.json(
      { error: "Failed to update pinned state" },
      { status: 500 },
    );
  }
}
