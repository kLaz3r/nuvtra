import { NextResponse } from "next/server";
import { db } from "~/server/db";
import { postViews } from "~/server/db/schema";
import { enforceRateLimit } from "~/server/rate-limit";
import { getUserFromRequest } from "~/server/session";
import { canViewAuthorContent } from "~/server/visibility";

export async function POST(request: Request) {
  try {
    const currentUser = await getUserFromRequest(request);
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const limited = await enforceRateLimit({
      request,
      scope: "posts:view",
      identifier: currentUser.id,
      limit: 300,
      windowSeconds: 600,
    });
    if (limited) return limited;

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
    if (post.authorId === currentUser.id) {
      return NextResponse.json({ tracked: false });
    }
    await db
      .insert(postViews)
      .values({ postId, viewerId: currentUser.id })
      .onConflictDoNothing();
    return NextResponse.json({ tracked: true });
  } catch (error) {
    console.error("Error tracking post view:", error);
    return NextResponse.json(
      { error: "Failed to track post view" },
      { status: 500 },
    );
  }
}
