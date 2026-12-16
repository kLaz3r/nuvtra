import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "~/server/db";
import { posts } from "~/server/db/schema";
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

    const deleted = await db
      .delete(posts)
      .where(and(eq(posts.id, postId), eq(posts.authorId, currentUser.id)))
      .returning();

    if (deleted.length === 0) {
      return NextResponse.json(
        { error: "Post not found or not owned by you" },
        { status: 404 },
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting post:", error);
    return NextResponse.json(
      { error: "Failed to delete post" },
      { status: 500 },
    );
  }
}
