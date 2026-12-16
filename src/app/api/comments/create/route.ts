import { NextResponse } from "next/server";
import { extractMentions } from "~/lib/mentions";
import { createNotification } from "~/lib/notifications";
import { db } from "~/server/db";
import { comments } from "~/server/db/schema";
import { notifyMentions } from "~/server/mentions";
import { enforceRateLimit } from "~/server/rate-limit";
import { getUserFromRequest } from "~/server/session";

type CreateCommentRequest = {
  postId: string;
  content: string;
};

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

    const body = (await request
      .json()
      .catch(() => null)) as CreateCommentRequest | null;
    const postId = body?.postId;
    const content = body?.content?.trim();

    if (!postId || !content) {
      return NextResponse.json(
        { error: "Post ID and comment content are required" },
        { status: 400 },
      );
    }
    if (content.length > 1000) {
      return NextResponse.json(
        { error: "Comment must be 1000 characters or less" },
        { status: 400 },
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
      with: {
        author: true,
      },
    });

    if (!post) {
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

    if (post.author.id !== userId) {
      await createNotification({
        type: "COMMENT",
        userId: post.author.id,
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
      excludeIds: [post.author.id],
    });

    return NextResponse.json({
      message: "Comment created successfully",
      comment: newComment[0],
    });
  } catch (error) {
    console.error("Error creating comment:", error);
    return NextResponse.json(
      { error: "Failed to create comment" },
      { status: 500 },
    );
  }
}
