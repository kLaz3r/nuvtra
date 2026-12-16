import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { extractHashtags } from "~/lib/hashtags";
import { db } from "~/server/db";
import { posts } from "~/server/db/schema";
import { getUserFromRequest } from "~/server/session";

type UpdatePostRequest = {
  postId: string;
  content: string;
  image?: string | null;
};

export async function POST(request: Request) {
  try {
    const currentUser = await getUserFromRequest(request);
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json()) as UpdatePostRequest;
    const content = body.content?.trim();
    if (!body.postId || !content) {
      return NextResponse.json(
        { error: "Post ID and content are required" },
        { status: 400 },
      );
    }
    if (content.length > 5000) {
      return NextResponse.json(
        { error: "Post content must be 5000 characters or less" },
        { status: 400 },
      );
    }
    if (
      body.image !== undefined &&
      body.image !== null &&
      !/^https?:\/\//.test(body.image)
    ) {
      return NextResponse.json({ error: "Invalid image URL" }, { status: 400 });
    }

    const updated = await db
      .update(posts)
      .set({
        content,
        hashtags: extractHashtags(content),
        ...(body.image !== undefined ? { imageUrl: body.image } : {}),
      })
      .where(and(eq(posts.id, body.postId), eq(posts.authorId, currentUser.id)))
      .returning();

    if (updated.length === 0) {
      return NextResponse.json(
        { error: "Post not found or not owned by you" },
        { status: 404 },
      );
    }

    return NextResponse.json({ post: updated[0] });
  } catch (error) {
    console.error("Error updating post:", error);
    return NextResponse.json(
      { error: "Failed to update post" },
      { status: 500 },
    );
  }
}
