import { and, desc, eq, inArray, isNull, lt, notInArray, or } from "drizzle-orm";
import { NextResponse } from "next/server";
import { decodeCursor, encodeCursor, parseLimit } from "~/lib/cursor";
import { db } from "~/server/db";
import { collectionPosts, posts } from "~/server/db/schema";
import {
  getLikeSummaries,
  getVisibleCommentCounts,
  withPostMeta,
} from "~/server/post-stats";
import { getUserFromRequest } from "~/server/session";
import { publicUserColumns } from "~/server/users";
import { getHiddenAuthorIds } from "~/server/visibility";

type CollectionCursor = { timestamp?: unknown; id?: unknown };

export async function GET(request: Request) {
  try {
    const currentUser = await getUserFromRequest(request);
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { searchParams } = new URL(request.url);
    const collectionId = searchParams.get("collectionId");
    if (!collectionId) {
      return NextResponse.json(
        { error: "Collection ID is required" },
        { status: 400 },
      );
    }
    const collection = await db.query.collections.findFirst({
      where: (collections, { and, eq }) =>
        and(
          eq(collections.id, collectionId),
          eq(collections.userId, currentUser.id),
        ),
    });
    if (!collection) {
      return NextResponse.json(
        { error: "Collection not found" },
        { status: 404 },
      );
    }

    const limit = parseLimit(searchParams.get("limit"), 10, 30);
    const cursor = decodeCursor<CollectionCursor>(searchParams.get("cursor"));
    const conditions = [eq(collectionPosts.collectionId, collectionId)];
    if (cursor) {
      if (
        typeof cursor.timestamp !== "string" ||
        typeof cursor.id !== "string"
      ) {
        return NextResponse.json({ error: "Invalid cursor" }, { status: 400 });
      }
      const cursorDate = new Date(cursor.timestamp);
      if (Number.isNaN(cursorDate.getTime())) {
        return NextResponse.json({ error: "Invalid cursor" }, { status: 400 });
      }
      conditions.push(
        or(
          lt(collectionPosts.createdAt, cursorDate),
          and(
            eq(collectionPosts.createdAt, cursorDate),
            lt(collectionPosts.id, cursor.id),
          ),
        )!,
      );
    }

    const itemRows = await db
      .select({
        id: collectionPosts.id,
        postId: collectionPosts.postId,
        createdAt: collectionPosts.createdAt,
      })
      .from(collectionPosts)
      .where(and(...conditions))
      .orderBy(desc(collectionPosts.createdAt), desc(collectionPosts.id))
      .limit(limit + 1);

    const hasMore = itemRows.length > limit;
    const pageItems = hasMore ? itemRows.slice(0, limit) : itemRows;
    const postIds = pageItems.map((item) => item.postId);
    if (postIds.length === 0) {
      return NextResponse.json({
        posts: [],
        nextCursor: null,
        collection: { id: collection.id, name: collection.name },
      });
    }
    const hiddenAuthorIds = await getHiddenAuthorIds(currentUser.id);
    const postConditions = [
      inArray(posts.id, postIds),
      eq(posts.status, "published"),
      eq(posts.moderationStatus, "visible"),
      isNull(posts.deletedAt),
    ];
    if (hiddenAuthorIds.length > 0) {
      postConditions.push(notInArray(posts.authorId, hiddenAuthorIds));
    }
    const fullPosts = await db.query.posts.findMany({
      where: and(...postConditions),
      with: {
        author: { columns: publicUserColumns },
      },
    });
    const [commentCounts, likeSummaries] = await Promise.all([
      getVisibleCommentCounts(postIds),
      getLikeSummaries(postIds, currentUser.id),
    ]);
    const postById = new Map(fullPosts.map((post) => [post.id, post]));
    const orderedPosts = postIds
      .map((id) => postById.get(id))
      .filter((post): post is NonNullable<typeof post> => Boolean(post))
      .map((post) =>
        withPostMeta(post, {
          saved: true,
          suggested: false,
          commentsCount: commentCounts.get(post.id) ?? 0,
          likeSummary: likeSummaries.get(post.id),
        }),
      );
    const last = pageItems[pageItems.length - 1];
    const nextCursor =
      hasMore && last
        ? encodeCursor({
            timestamp: last.createdAt.toISOString(),
            id: last.id,
          })
        : null;
    return NextResponse.json({
      posts: orderedPosts,
      nextCursor,
      collection: { id: collection.id, name: collection.name },
    });
  } catch (error) {
    console.error("Error fetching collection posts:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
