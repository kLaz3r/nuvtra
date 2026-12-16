import { NextResponse } from "next/server";
import { extractHashtags } from "~/lib/hashtags";
import { db } from "~/server/db";
import { posts } from "~/server/db/schema";
import { getUserFromRequest } from "~/server/session";

export async function POST(request: Request) {
  try {
    const currentUser = await getUserFromRequest(request);
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const postData = (await request.json()) as {
      bodyText: string;
      image: string | null;
    };

    // Validate required fields
    if (!postData.bodyText) {
      return NextResponse.json(
        { error: "Body text is required" },
        { status: 400 },
      );
    }

    // Create new post
    const newPost = await db
      .insert(posts)
      .values({
        authorId: currentUser.id,
        content: postData.bodyText,
        imageUrl: postData.image ?? null,
        hashtags: extractHashtags(postData.bodyText),
      })
      .returning();

    return NextResponse.json({
      message: "Post created successfully",
      post: newPost[0],
    });
  } catch (error: unknown) {
    // Check for unique constraint violations
    if ((error as { code?: string }).code === "23505") {
      // PostgreSQL unique violation code
      return NextResponse.json(
        { error: "Post already exists" },
        { status: 409 },
      );
    }

    console.error("Error creating post:", error);
    return NextResponse.json(
      { error: "Failed to create post" },
      { status: 500 },
    );
  }
}
