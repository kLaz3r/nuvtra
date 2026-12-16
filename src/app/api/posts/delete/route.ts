import { and, eq, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "~/server/db";
import { posts } from "~/server/db/schema";
import { deleteManagedBlobs } from "~/server/blob-cleanup";
import { invalidateProfileCache } from "~/server/profiles";
import { enforceRateLimit } from "~/server/rate-limit";
import { getUserFromRequest } from "~/server/session";

export async function POST(request: Request) {
  try {
    const currentUser = await getUserFromRequest(request);
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const limited = await enforceRateLimit({
      request,
      scope: "posts:delete",
      identifier: currentUser.id,
      limit: 60,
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

    const [deleted] = await db
      .update(posts)
      .set({ deletedAt: new Date() })
      .where(
        and(
          eq(posts.id, postId),
          eq(posts.authorId, currentUser.id),
          isNull(posts.deletedAt),
        ),
      )
      .returning();

    if (!deleted) {
      return NextResponse.json(
        { error: "Post not found or not owned by you" },
        { status: 404 },
      );
    }

    await deleteManagedBlobs([deleted.imageUrl, ...deleted.mediaUrls]);
    invalidateProfileCache();

    return NextResponse.json({ success: true, deletedAt: deleted.deletedAt });
  } catch (error) {
    console.error("Error deleting post:", error);
    return NextResponse.json(
      { error: "Failed to delete post" },
      { status: 500 },
    );
  }
}
