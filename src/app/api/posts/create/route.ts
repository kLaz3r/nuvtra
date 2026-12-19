import { NextResponse } from "next/server";
import { isUniqueViolation } from "~/lib/db-errors";
import { extractHashtags } from "~/lib/hashtags";
import { extractMentions } from "~/lib/mentions";
import { toOwnPostDto } from "~/lib/post-mapper";
import { firstZodError, postCreateSchema } from "~/lib/validation";
import { db } from "~/server/db";
import { posts } from "~/server/db/schema";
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
      scope: "posts:create",
      identifier: currentUser.id,
      limit: 20,
      windowSeconds: 3600,
    });
    if (limited) return limited;

    const parsed = postCreateSchema.safeParse(
      await request.json().catch(() => null),
    );
    if (!parsed.success) {
      return NextResponse.json(
        { error: firstZodError(parsed.error) },
        { status: 400 },
      );
    }
    const body = parsed.data;
    const content = body.bodyText;

    const rawMedia = Array.isArray(body.mediaUrls)
      ? body.mediaUrls
      : body.image
        ? [body.image]
        : [];
    const mediaUrls = rawMedia
      .map((url) => (typeof url === "string" ? url.trim() : ""))
      .filter(Boolean);

    const status = body.status ?? "published";
    let scheduledAt: Date | null = null;
    if (status === "scheduled") {
      scheduledAt = new Date(body.scheduledAt!);
    }

    const hashtags = extractHashtags(content);
    const mentions = extractMentions(content);
    const [created] = await db
      .insert(posts)
      .values({
        authorId: currentUser.id,
        content,
        imageUrl: mediaUrls[0] ?? null,
        mediaUrls,
        hashtags,
        mentions,
        status,
        scheduledAt,
        timestamp:
          status === "scheduled" && scheduledAt ? scheduledAt : new Date(),
      })
      .returning();

    if (status === "published" && created) {
      await notifyMentions({
        usernames: mentions,
        actorId: currentUser.id,
        actorUsername: currentUser.name?.trim() || currentUser.username,
        postId: created.id,
        context: "într-o postare",
      });
    }

    if (!created) {
      return NextResponse.json(
        { error: "Failed to create post" },
        { status: 500 },
      );
    }
    return NextResponse.json({
      message: "Post created successfully",
      post: toOwnPostDto(created),
    });
  } catch (error: unknown) {
    if (isUniqueViolation(error)) {
      return NextResponse.json({ error: "Post already exists" }, { status: 409 });
    }
    console.error("Error creating post:", error);
    return NextResponse.json(
      { error: "Failed to create post" },
      { status: 500 },
    );
  }
}
