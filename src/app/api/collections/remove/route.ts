import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "~/server/db";
import { collectionPosts } from "~/server/db/schema";
import { getUserFromRequest } from "~/server/session";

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
    await db
      .delete(collectionPosts)
      .where(
        and(
          eq(collectionPosts.collectionId, collectionId),
          eq(collectionPosts.postId, postId),
        ),
      );
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error removing post from collection:", error);
    return NextResponse.json(
      { error: "Failed to remove post from collection" },
      { status: 500 },
    );
  }
}
