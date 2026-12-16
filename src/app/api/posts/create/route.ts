import { NextResponse } from "next/server";
import { isUniqueViolation } from "~/lib/db-errors";
import { extractHashtags } from "~/lib/hashtags";
import { extractMentions } from "~/lib/mentions";
import { db } from "~/server/db";
import { posts } from "~/server/db/schema";
import { notifyMentions } from "~/server/mentions";
import { enforceRateLimit } from "~/server/rate-limit";
import { getUserFromRequest } from "~/server/session";

type CreatePostBody = {
  bodyText?: string;
  image?: string | null;
  mediaUrls?: string[] | null;
  status?: "published" | "draft" | "scheduled";
  scheduledAt?: string | null;
};

function isHttpUrl(value: string) {
  return /^https?:\/\//.test(value);
}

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

    const body = (await request.json()) as CreatePostBody;
    const content = body.bodyText?.trim();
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

    const rawMedia = Array.isArray(body.mediaUrls)
      ? body.mediaUrls
      : body.image
        ? [body.image]
        : [];
    const mediaUrls = rawMedia
      .map((url) => (typeof url === "string" ? url.trim() : ""))
      .filter(Boolean);
    if (mediaUrls.length > 4) {
      return NextResponse.json(
        { error: "A post can include up to 4 media items" },
        { status: 400 },
      );
    }
    if (mediaUrls.some((url) => !isHttpUrl(url))) {
      return NextResponse.json({ error: "Invalid media URL" }, { status: 400 });
    }

    const status = body.status ?? "published";
    if (!["published", "draft", "scheduled"].includes(status)) {
      return NextResponse.json({ error: "Invalid post status" }, { status: 400 });
    }
    let scheduledAt: Date | null = null;
    if (status === "scheduled") {
      if (!body.scheduledAt) {
        return NextResponse.json(
          { error: "A scheduled post requires scheduledAt" },
          { status: 400 },
        );
      }
      scheduledAt = new Date(body.scheduledAt);
      if (
        Number.isNaN(scheduledAt.getTime()) ||
        scheduledAt.getTime() <= Date.now()
      ) {
        return NextResponse.json(
          { error: "scheduledAt must be in the future" },
          { status: 400 },
        );
      }
    } else if (status === "published") {
      scheduledAt = null;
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

    return NextResponse.json({
      message: "Post created successfully",
      post: created,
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
