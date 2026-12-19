import { and, eq, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { extractHashtags } from "~/lib/hashtags";
import { extractMentions } from "~/lib/mentions";
import { toOwnPostDto } from "~/lib/post-mapper";
import { firstZodError, postUpdateSchema } from "~/lib/validation";
import { db } from "~/server/db";
import { posts } from "~/server/db/schema";
import { deleteManagedBlobs } from "~/server/blob-cleanup";
import { notifyMentions } from "~/server/mentions";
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
      scope: "posts:update",
      identifier: currentUser.id,
      limit: 60,
      windowSeconds: 600,
    });
    if (limited) return limited;

    const parsed = postUpdateSchema.safeParse(
      await request.json().catch(() => null),
    );
    if (!parsed.success) {
      return NextResponse.json(
        { error: firstZodError(parsed.error) },
        { status: 400 },
      );
    }
    const body = parsed.data;
    const content = body.content;
    const mediaUrls =
      body.mediaUrls !== undefined
        ? (body.mediaUrls ?? []).map((url) => url.trim()).filter(Boolean)
        : body.image !== undefined
          ? body.image
            ? [body.image]
            : []
          : null;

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

    if (mediaUrls !== null) {
      const nextSet = new Set(mediaUrls);
      const removed = [existing.imageUrl, ...existing.mediaUrls].filter(
        (url): url is string => Boolean(url) && !nextSet.has(url!),
      );
      await deleteManagedBlobs(removed);
    }

    const newMentions = mentions.filter((m) => !existing.mentions.includes(m));
    await notifyMentions({
      usernames: newMentions,
      actorId: currentUser.id,
      actorUsername: currentUser.name?.trim() || currentUser.username,
      postId: body.postId,
      context: "într-o postare",
    });

    if (!updated[0]) {
      return NextResponse.json({ error: "Failed to update post" }, { status: 500 });
    }
    return NextResponse.json({ post: toOwnPostDto(updated[0]) });
  } catch (error) {
    console.error("Error updating post:", error);
    return NextResponse.json(
      { error: "Failed to update post" },
      { status: 500 },
    );
  }
}
