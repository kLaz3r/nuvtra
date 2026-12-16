import { NextResponse } from "next/server";
import { db } from "~/server/db";
import { savedPosts } from "~/server/db/schema";
import { getUserFromRequest } from "~/server/session";
import { canViewAuthorContent } from "~/server/visibility";

export async function POST(request: Request) {
  try {
    const currentUser = await getUserFromRequest(request);
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { postId } = (await request.json()) as { postId?: string };
    if (!postId) {
      return NextResponse.json(
        { error: "Post ID is required" },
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
      columns: { id: true, authorId: true },
    });
    if (
      !post ||
      !(await canViewAuthorContent(currentUser.id, post.authorId))
    ) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }
    await db
      .insert(savedPosts)
      .values({ userId: currentUser.id, postId })
      .onConflictDoNothing();
    return NextResponse.json({ saved: true });
  } catch (error) {
    console.error("Error saving post:", error);
    return NextResponse.json(
      { error: "Failed to save post" },
      { status: 500 },
    );
  }
}
