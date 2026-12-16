import { and, desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { encodeCursor } from "~/lib/cursor";
import { db } from "~/server/db";
import { comments, posts, savedPosts } from "~/server/db/schema";
import { publishDueScheduledPosts } from "~/server/publish-scheduled";
import { getUserFromRequest } from "~/server/session";

const INITIAL_COMMENTS = 20;

export async function GET(request: Request, context: { params: Promise<{ "post-id": string }> }) {
  try {
    const currentUser = await getUserFromRequest(request);
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await publishDueScheduledPosts();
    const { "post-id": postId } = await context.params;
    const post = await db.query.posts.findFirst({
      where: eq(posts.id, postId),
      with: {
        author: {
          columns: {
            id: true,
            name: true,
            username: true,
            avatar: true,
            location: true,
            bio: true,
            verified: true,
            createdAt: true,
          },
        },
        comments: {
          where: (comments, { eq }) =>
            eq(comments.moderationStatus, "visible"),
          with: {
            author: {
              columns: {
                id: true,
                name: true,
                username: true,
                avatar: true,
                location: true,
                verified: true,
              },
            },
          },
          orderBy: [desc(comments.timestamp), desc(comments.id)],
          limit: INITIAL_COMMENTS + 1,
        },
        likes: true,
      },
    });

    if (!post) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }
    if (
      post.deletedAt ||
      post.moderationStatus !== "visible" ||
      (post.status !== "published" && post.author.id !== currentUser.id)
    ) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }

    const hasMoreComments = post.comments.length > INITIAL_COMMENTS;
    const pageComments = hasMoreComments
      ? post.comments.slice(0, INITIAL_COMMENTS)
      : post.comments;
    const lastComment = pageComments[pageComments.length - 1];
    const commentsNextCursor =
      hasMoreComments && lastComment
        ? encodeCursor({
            timestamp: lastComment.timestamp.toISOString(),
            id: lastComment.id,
          })
        : null;

    const saved = await db.query.savedPosts.findFirst({
      where: and(
        eq(savedPosts.userId, currentUser.id),
        eq(savedPosts.postId, post.id),
      ),
    });

    return NextResponse.json({
      ...post,
      saved: Boolean(saved),
      suggested: false,
      comments: pageComments,
      commentsNextCursor,
    });
  } catch (error) {
    console.error("Error fetching post:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
