import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "~/server/db";
import { savedPosts } from "~/server/db/schema";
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
    await db
      .delete(savedPosts)
      .where(
        and(
          eq(savedPosts.userId, currentUser.id),
          eq(savedPosts.postId, postId),
        ),
      );
    return NextResponse.json({ saved: false });
  } catch (error) {
    console.error("Error unsaving post:", error);
    return NextResponse.json(
      { error: "Failed to unsave post" },
      { status: 500 },
    );
  }
}
