import { and, eq, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { extractHashtags } from "~/lib/hashtags";
import { extractMentions } from "~/lib/mentions";
import { db } from "~/server/db";
import { posts } from "~/server/db/schema";
import { notifyMentions } from "~/server/mentions";
import { getUserFromRequest } from "~/server/session";

type UpdatePostRequest = {
  postId: string;
  content: string;
  image?: string | null;
  mediaUrls?: string[] | null;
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
    const mediaUrls =
      body.mediaUrls !== undefined
        ? (body.mediaUrls ?? []).map((url) => url.trim()).filter(Boolean)
        : body.image !== undefined
          ? body.image
            ? [body.image]
            : []
          : null;
    if (mediaUrls && mediaUrls.length > 4) {
      return NextResponse.json(
        { error: "A post can include up to 4 media items" },
        { status: 400 },
      );
    }
    if (mediaUrls?.some((url) => !/^https?:\/\//.test(url))) {
      return NextResponse.json({ error: "Invalid media URL" }, { status: 400 });
    }

    const existing = await db.query.posts.findFirst({
      where: and(
        eq(posts.id, body.postId),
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

    const hashtags = extractHashtags(content);
    const mentions = extractMentions(content);
    const updated = await db
      .update(posts)
      .set({
        content,
        hashtags,
        mentions,
        ...(mediaUrls !== null
          ? { mediaUrls, imageUrl: mediaUrls[0] ?? null }
          : {}),
      })
      .where(eq(posts.id, body.postId))
      .returning();

    const newMentions = mentions.filter((m) => !existing.mentions.includes(m));
    await notifyMentions({
      usernames: newMentions,
      actorId: currentUser.id,
      actorUsername: currentUser.name?.trim() || currentUser.username,
      postId: body.postId,
      context: "într-o postare",
    });

    return NextResponse.json({ post: updated[0] });
  } catch (error) {
    console.error("Error updating post:", error);
    return NextResponse.json(
      { error: "Failed to update post" },
      { status: 500 },
    );
  }
}
