import { NextResponse } from "next/server";
import { extractMentions } from "~/lib/mentions";
import { createNotification } from "~/lib/notifications";
import { commentCreateSchema, firstZodError } from "~/lib/validation";
import { db } from "~/server/db";
import { comments } from "~/server/db/schema";
import { notifyMentions } from "~/server/mentions";
import { enforceRateLimit } from "~/server/rate-limit";
import { getUserFromRequest } from "~/server/session";
import { canViewAuthorContent } from "~/server/visibility";

export async function POST(request: Request) {
  try {
    const currentUser = await getUserFromRequest(request);
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const limited = await enforceRateLimit({
      request,
      scope: "comments:create",
      identifier: currentUser.id,
      limit: 30,
      windowSeconds: 600,
    });
    if (limited) return limited;

    const parsed = commentCreateSchema.safeParse(
      await request.json().catch(() => null),
    );
    if (!parsed.success) {
      return NextResponse.json(
        { error: firstZodError(parsed.error) },
        { status: 400 },
      );
    }
    const { postId, content } = parsed.data;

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

    const userId = currentUser.id;
    const mentions = extractMentions(content);
    const newComment = await db
      .insert(comments)
      .values({
        postId,
        content,
        authorId: userId,
        mentions,
      })
      .returning();


    if (post.authorId !== userId) {
      await createNotification({
        type: "COMMENT",
        userId: post.authorId,
        createdById: userId,
        message: `${currentUser.name?.trim() || currentUser.username} a comentat la postarea ta`,
        postId: postId,
      });
    }

    await notifyMentions({
      usernames: mentions,
      actorId: userId,
      actorUsername: currentUser.name?.trim() || currentUser.username,
      postId,
      context: "într-un comentariu",
      excludeIds: [post.authorId],
    });

    const created = newComment[0];
    if (!created) {
      return NextResponse.json(
        { error: "Failed to create comment" },
        { status: 500 },
      );
    }
    return NextResponse.json({
      message: "Comment created successfully",
      comment: {
        id: created.id,
        postId: created.postId,
        authorId: created.authorId,
        content: created.content,
        timestamp: created.timestamp,
        mentions: created.mentions,
      },
    });
  } catch (error) {
    console.error("Error creating comment:", error);
    return NextResponse.json(
      { error: "Failed to create comment" },
      { status: 500 },
    );
  }
}
