import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "~/server/db";
import { posts, sessions, stories, users } from "~/server/db/schema";
import { deleteManagedBlobs } from "~/server/blob-cleanup";
import { invalidateProfileCache } from "~/server/profiles";
import { getUserFromRequest } from "~/server/session";

export async function POST(request: Request) {
  try {
    const currentUser = await getUserFromRequest(request);
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const [user, userPosts, userStories] = await Promise.all([
      db.query.users.findFirst({
        where: eq(users.id, currentUser.id),
        columns: { avatar: true },
      }),
      db.query.posts.findMany({
        where: eq(posts.authorId, currentUser.id),
        columns: { imageUrl: true, mediaUrls: true },
      }),
      db.query.stories.findMany({
        where: eq(stories.authorId, currentUser.id),
        columns: { imageUrl: true },
      }),
    ]);

    await db
      .update(users)
      .set({ deletedAt: new Date() })
      .where(eq(users.id, currentUser.id));
    await db.delete(sessions).where(eq(sessions.userId, currentUser.id));
    invalidateProfileCache(currentUser.id, currentUser.username);

    await deleteManagedBlobs([
      user?.avatar,
      ...userPosts.flatMap((post) => [post.imageUrl, ...post.mediaUrls]),
      ...userStories.map((story) => story.imageUrl),
    ]);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting account:", error);
    return NextResponse.json(
      { error: "Failed to delete account" },
      { status: 500 },
    );
  }
}
