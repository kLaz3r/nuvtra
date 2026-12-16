import { NextResponse } from "next/server";
import { db } from "~/server/db";
import { collectionPosts } from "~/server/db/schema";
import { getUserFromRequest } from "~/server/session";
import { canViewAuthorContent } from "~/server/visibility";

export async function POST(request: Request) {
  try {
    const currentUser = await getUserFromRequest(request);
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { collectionId, postId } = (await request.json()) as {
      collectionId?: string;
      postId?: string;
    };
    if (!collectionId || !postId) {
      return NextResponse.json(
        { error: "Collection ID and post ID are required" },
        { status: 400 },
      );
    }
    const collection = await db.query.collections.findFirst({
      where: (collections, { and, eq }) =>
        and(
          eq(collections.id, collectionId),
          eq(collections.userId, currentUser.id),
        ),
    });
    if (!collection) {
      return NextResponse.json(
        { error: "Collection not found" },
        { status: 404 },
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
      .insert(collectionPosts)
      .values({ collectionId, postId })
      .onConflictDoNothing();
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error adding post to collection:", error);
    return NextResponse.json(
      { error: "Failed to add post to collection" },
      { status: 500 },
    );
  }
}
