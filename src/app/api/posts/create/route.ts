import { NextResponse } from "next/server";
import { isUniqueViolation } from "~/lib/db-errors";
import { extractHashtags } from "~/lib/hashtags";
import { extractMentions } from "~/lib/mentions";
import { db } from "~/server/db";
import { posts } from "~/server/db/schema";
import { notifyMentions } from "~/server/mentions";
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
    const content = postData.bodyText?.trim();

    // Validate required fields
    if (!content) {
      return NextResponse.json(
        { error: "Body text is required" },
        { status: 400 },
      );
    }
    if (content.length > 5000) {
      return NextResponse.json(
        { error: "Post content must be 5000 characters or less" },
        { status: 400 },
      );
    }

    const hashtags = extractHashtags(content);
    const mentions = extractMentions(content);

    // Create new post
    const newPost = await db
      .insert(posts)
      .values({
        authorId: currentUser.id,
        content,
        imageUrl: postData.image ?? null,
        hashtags,
        mentions,
      })
      .returning();

    await notifyMentions({
      usernames: mentions,
      actorId: currentUser.id,
      actorUsername: currentUser.username ?? currentUser.name,
      postId: newPost[0]?.id,
      context: "într-o postare",
    });

    return NextResponse.json({
      message: "Post created successfully",
      post: newPost[0],
    });
  } catch (error: unknown) {
    // Check for unique constraint violations
    if (isUniqueViolation(error)) {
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
