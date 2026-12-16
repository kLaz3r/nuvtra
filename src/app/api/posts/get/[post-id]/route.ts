import { and, desc, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { encodeCursor } from "~/lib/cursor";
import { db } from "~/server/db";
import { comments, posts, savedPosts } from "~/server/db/schema";
import { getLikeSummaries, withPostMeta } from "~/server/post-stats";
import { publishDueScheduledPosts } from "~/server/publish-scheduled";
import { getUserFromRequest } from "~/server/session";
import { publicUserColumns } from "~/server/users";
import { canViewAuthorContent } from "~/server/visibility";

const INITIAL_COMMENTS = 20;

export async function GET(
  request: Request,
  context: { params: Promise<{ "post-id": string }> },
) {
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
        author: { columns: publicUserColumns },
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
      },
    });

    if (!post) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }
    const canView = await canViewAuthorContent(currentUser.id, post.authorId);
    if (
      !canView ||
      post.deletedAt ||
      post.moderationStatus !== "visible" ||
      (post.status !== "published" && post.authorId !== currentUser.id)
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

    const [saved, likeSummaries] = await Promise.all([
      db.query.savedPosts.findFirst({
        where: and(
          eq(savedPosts.userId, currentUser.id),
          eq(savedPosts.postId, post.id),
        ),
        columns: { id: true },
      }),
      getLikeSummaries([post.id], currentUser.id),
    ]);

    return NextResponse.json({
      ...withPostMeta(post, {
        saved: Boolean(saved),
        suggested: false,
        commentsCount: pageComments.length,
        likeSummary: likeSummaries.get(post.id),
      }),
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
