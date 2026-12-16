import { and, desc, eq, inArray, isNull, lt, notInArray, or, sql, type SQL } from "drizzle-orm";
import { NextResponse } from "next/server";
import { decodeCursor, encodeCursor, parseLimit } from "~/lib/cursor";
import { db } from "~/server/db";
import { follows, posts, savedPosts } from "~/server/db/schema";
import { publishDueScheduledPosts } from "~/server/publish-scheduled";
import {
  getLikeSummaries,
  getVisibleCommentCounts,
  withPostMeta,
} from "~/server/post-stats";
import { getUserFromRequest } from "~/server/session";
import { publicUserColumns } from "~/server/users";
import { getHiddenAuthorIds } from "~/server/visibility";

type FeedCursor = {
  timestamp?: unknown;
  id?: unknown;
  relevance?: unknown;
  interests?: unknown;
};

async function getSavedPostIds(userId: string, postIds: string[]) {
  if (postIds.length === 0) return new Set<string>();
  const rows = await db
    .select({ postId: savedPosts.postId })
    .from(savedPosts)
    .where(
      and(
        eq(savedPosts.userId, userId),
        inArray(savedPosts.postId, postIds),
      ),
    );
  return new Set(rows.map((row) => row.postId));
}

export async function GET(request: Request) {
  try {
    const currentUser = await getUserFromRequest(request);
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    await publishDueScheduledPosts();
    const hiddenAuthorIds = await getHiddenAuthorIds(currentUser.id);

    const { searchParams } = new URL(request.url);
    const limit = parseLimit(searchParams.get("limit"), 10, 30);
    const tab =
      searchParams.get("tab") === "following" ? "following" : "for-you";
    const cursor = decodeCursor<FeedCursor>(searchParams.get("cursor"));

    let cursorDate: Date | null = null;
    if (cursor) {
      if (typeof cursor.timestamp !== "string" || typeof cursor.id !== "string") {
        return NextResponse.json({ error: "Invalid cursor" }, { status: 400 });
      }
      cursorDate = new Date(cursor.timestamp);
      if (Number.isNaN(cursorDate.getTime())) {
        return NextResponse.json({ error: "Invalid cursor" }, { status: 400 });
      }
    }

    if (tab === "following") {
      const followedRows = await db
        .select({ followingId: follows.followingId })
        .from(follows)
        .where(eq(follows.followerId, currentUser.id));
      const followedIds = followedRows.map((row) => row.followingId);
      if (followedIds.length === 0) {
        return NextResponse.json({ posts: [], nextCursor: null });
      }

      const conditions: SQL[] = [
        inArray(posts.authorId, followedIds),
        eq(posts.status, "published"),
        eq(posts.moderationStatus, "visible"),
        isNull(posts.deletedAt),
      ];
      if (hiddenAuthorIds.length > 0) {
        conditions.push(notInArray(posts.authorId, hiddenAuthorIds));
      }
      if (cursor && cursorDate && typeof cursor.id === "string") {
        conditions.push(
          or(
            lt(posts.timestamp, cursorDate),
            and(eq(posts.timestamp, cursorDate), lt(posts.id, cursor.id)),
          )!,
        );
      }

      const rows = await db.query.posts.findMany({
        where: and(...conditions),
        with: {
          author: { columns: publicUserColumns },
        },
        orderBy: [desc(posts.timestamp), desc(posts.id)],
        limit: limit + 1,
      });

      const hasMore = rows.length > limit;
      const page = hasMore ? rows.slice(0, limit) : rows;
      const pageIds = page.map((post) => post.id);
      const [savedIds, commentCounts, likeSummaries] = await Promise.all([
        getSavedPostIds(currentUser.id, pageIds),
        getVisibleCommentCounts(pageIds),
        getLikeSummaries(pageIds, currentUser.id),
      ]);
      const last = page[page.length - 1];
      const nextCursor =
        hasMore && last
          ? encodeCursor({
              timestamp: last.timestamp.toISOString(),
              id: last.id,
            })
          : null;

      return NextResponse.json({
        posts: page.map((post) =>
          withPostMeta(post, {
            saved: savedIds.has(post.id),
            suggested: false,
            commentsCount: commentCounts.get(post.id) ?? 0,
            likeSummary: likeSummaries.get(post.id),
          }),
        ),
        nextCursor,
      });
    }

    // "For You": rank posts by overlap with hashtags from liked, saved, and
    // followed accounts' posts; fall back to newest when there are no interests.
    // The interest snapshot is stored in the cursor so pagination stays stable
    // even if the viewer's interests change while scrolling.
    let interestTags: string[] | null = null;
    if (cursor && typeof cursor.interests === "string") {
      try {
        const parsed: unknown = JSON.parse(cursor.interests);
        if (
          Array.isArray(parsed) &&
          parsed.every((tag): tag is string => typeof tag === "string")
        ) {
          interestTags = parsed;
        }
      } catch {
        interestTags = null;
      }
    }
    if (interestTags === null) {
      const interestRows = await db.execute<{ tag: string }>(sql`
        SELECT DISTINCT tag FROM (
          SELECT unnest(p.hashtags) AS tag
          FROM nuvtra_post p
          JOIN nuvtra_like l ON l.post_id = p.id
          WHERE l.user_id = ${currentUser.id}
          UNION
          SELECT unnest(p.hashtags) AS tag
          FROM nuvtra_post p
          JOIN nuvtra_follow f ON f.following_id = p.author_id
          WHERE f.follower_id = ${currentUser.id}
          UNION
          SELECT unnest(p.hashtags) AS tag
          FROM nuvtra_post p
          JOIN nuvtra_saved_post s ON s.post_id = p.id
          WHERE s.user_id = ${currentUser.id}
        ) interest
        WHERE tag <> ''
      `);
      interestTags = Array.from(interestRows)
        .map((row) => row.tag)
        .filter(Boolean);
    }

    const hasInterests = interestTags.length > 0;
    const interestJson = JSON.stringify(interestTags);
    const relevanceExpr = hasInterests
      ? sql<number>`(
          SELECT count(*)::int
          FROM unnest(${posts.hashtags}) AS post_tag
          WHERE post_tag = ANY(
            ARRAY(SELECT jsonb_array_elements_text(${interestJson}::jsonb))
          )
        )`
      : sql<number>`0::int`;

    const forYouConditions: SQL[] = [
      eq(posts.status, "published"),
      eq(posts.moderationStatus, "visible"),
      isNull(posts.deletedAt),
    ];
    if (hiddenAuthorIds.length > 0) {
      forYouConditions.push(notInArray(posts.authorId, hiddenAuthorIds));
    }
    if (cursor && cursorDate && typeof cursor.id === "string") {
      const cursorRelevance =
        typeof cursor.relevance === "number"
          ? cursor.relevance
          : typeof cursor.relevance === "string"
            ? Number(cursor.relevance)
            : 0;
      if (!Number.isFinite(cursorRelevance)) {
        return NextResponse.json({ error: "Invalid cursor" }, { status: 400 });
      }
      const cursorIso = cursorDate.toISOString();
      if (hasInterests) {
        forYouConditions.push(sql`(
          (${relevanceExpr}) < ${cursorRelevance}
          OR (
            (${relevanceExpr}) = ${cursorRelevance}
            AND ${posts.timestamp} < ${cursorIso}::timestamptz
          )
          OR (
            (${relevanceExpr}) = ${cursorRelevance}
            AND ${posts.timestamp} = ${cursorIso}::timestamptz
            AND ${posts.id} < ${cursor.id}
          )
        )`);
      } else {
        forYouConditions.push(
          or(
            lt(posts.timestamp, cursorDate),
            and(eq(posts.timestamp, cursorDate), lt(posts.id, cursor.id)),
          )!,
        );
      }
    }

    const rankedRows = await db
      .select({
        id: posts.id,
        timestamp: posts.timestamp,
        relevance: relevanceExpr,
      })
      .from(posts)
      .where(and(...forYouConditions))
      .orderBy(
        ...(hasInterests ? [desc(relevanceExpr)] : []),
        desc(posts.timestamp),
        desc(posts.id),
      )
      .limit(limit + 1);

    const hasMore = rankedRows.length > limit;
    const pageRanked = hasMore ? rankedRows.slice(0, limit) : rankedRows;
    const ids = pageRanked.map((row) => row.id);
    if (ids.length === 0) {
      return NextResponse.json({ posts: [], nextCursor: null });
    }

    const fullPosts = await db.query.posts.findMany({
      where: inArray(posts.id, ids),
      with: {
        author: { columns: publicUserColumns },
      },
    });
    const [savedIds, commentCounts, likeSummaries] = await Promise.all([
      getSavedPostIds(currentUser.id, ids),
      getVisibleCommentCounts(ids),
      getLikeSummaries(ids, currentUser.id),
    ]);
    const postById = new Map(fullPosts.map((post) => [post.id, post]));
    const relevanceById = new Map(
      pageRanked.map((row) => [row.id, Number(row.relevance ?? 0)]),
    );

    const orderedPosts = ids
      .map((id) => postById.get(id))
      .filter((post): post is NonNullable<typeof post> => Boolean(post))
      .map((post) =>
        withPostMeta(post, {
          saved: savedIds.has(post.id),
          suggested: (relevanceById.get(post.id) ?? 0) > 0,
          commentsCount: commentCounts.get(post.id) ?? 0,
          likeSummary: likeSummaries.get(post.id),
        }),
      );

    const last = pageRanked[pageRanked.length - 1];
    const nextCursor =
      hasMore && last
        ? encodeCursor({
            relevance: Number(last.relevance ?? 0),
            timestamp: last.timestamp.toISOString(),
            id: last.id,
            interests: interestJson,
          })
        : null;

    return NextResponse.json({ posts: orderedPosts, nextCursor });
  } catch (error) {
    console.error("Error fetching posts:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
