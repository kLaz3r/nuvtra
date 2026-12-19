import { and, eq, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "~/server/db";
import { toOwnPostDto } from "~/lib/post-mapper";
import { posts } from "~/server/db/schema";
import { notifyMentions } from "~/server/mentions";
import { getUserFromRequest } from "~/server/session";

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
    const [updated] = await db
      .update(posts)
      .set({
        status: "published",
        scheduledAt: null,
        timestamp: existing.status === "published" ? existing.timestamp : new Date(),
      })
      .where(eq(posts.id, postId))
      .returning();
    if (existing.status !== "published") {
      await notifyMentions({
        usernames: existing.mentions,
        actorId: currentUser.id,
        actorUsername: currentUser.name?.trim() || currentUser.username,
        postId,
        context: "într-o postare",
      });
    }
    if (!updated) {
      return NextResponse.json({ error: "Failed to publish post" }, { status: 500 });
    }
    return NextResponse.json({ post: toOwnPostDto(updated) });
  } catch (error) {
    console.error("Error publishing post:", error);
    return NextResponse.json(
      { error: "Failed to publish post" },
      { status: 500 },
    );
  }
}
