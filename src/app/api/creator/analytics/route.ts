import { count, eq } from "drizzle-orm";
import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "~/server/db";
import { follows, profileViews } from "~/server/db/schema";
import { publishDueScheduledPosts } from "~/server/publish-scheduled";
import { getUserFromRequest } from "~/server/session";

type PostStatRow = {
  id: string;
  content: string;
  status: "published" | "draft" | "scheduled";
  pinned: boolean;
  timestamp: Date | string;
  scheduled_at: Date | string | null;
  likes: number;
  comments: number;
  views: number;
  bookmarks: number;
};

type GrowthRow = {
  date: string;
  followers: number;
  profile_views: number;
  post_views: number;
};

export async function GET(request: Request) {
  try {
    const currentUser = await getUserFromRequest(request);
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    await publishDueScheduledPosts();

    const [followerCount] = await db
      .select({ value: count() })
      .from(follows)
      .where(eq(follows.followingId, currentUser.id));
    const [profileViewCount] = await db
      .select({ value: count() })
      .from(profileViews)
      .where(eq(profileViews.profileUserId, currentUser.id));

    const postRows = await db.execute<PostStatRow>(sql`
      SELECT
        p.id,
        p.content,
        p.status,
        p.pinned,
        p.timestamp,
        p.scheduled_at,
        (SELECT count(*)::int FROM nuvtra_like l WHERE l.post_id = p.id) AS likes,
        (SELECT count(*)::int FROM nuvtra_comment c WHERE c.post_id = p.id) AS comments,
        (SELECT count(*)::int FROM nuvtra_post_view v WHERE v.post_id = p.id) AS views,
        (SELECT count(*)::int FROM nuvtra_saved_post s WHERE s.post_id = p.id) AS bookmarks
      FROM nuvtra_post p
      WHERE p.author_id = ${currentUser.id}
        AND p.deleted_at IS NULL
      ORDER BY p.timestamp DESC
      LIMIT 50
    `);

    const posts = Array.from(postRows).map((row) => ({
      id: row.id,
      content: row.content,
      status: row.status,
      pinned: Boolean(row.pinned),
      timestamp: new Date(row.timestamp).toISOString(),
      scheduledAt: row.scheduled_at
        ? new Date(row.scheduled_at).toISOString()
        : null,
      likes: Number(row.likes),
      comments: Number(row.comments),
      views: Number(row.views),
      bookmarks: Number(row.bookmarks),
    }));

    const growthRows = await db.execute<GrowthRow>(sql`
      WITH days AS (
        SELECT generate_series(
          CURRENT_DATE - INTERVAL '13 days',
          CURRENT_DATE,
          INTERVAL '1 day'
        )::date AS day
      )
      SELECT
        to_char(days.day, 'YYYY-MM-DD') AS date,
        (
          SELECT count(*)::int FROM nuvtra_follow f
          WHERE f.following_id = ${currentUser.id}
            AND f.timestamp::date = days.day
        ) AS followers,
        (
          SELECT count(*)::int FROM nuvtra_profile_view pv
          WHERE pv.profile_user_id = ${currentUser.id}
            AND pv.created_at::date = days.day
        ) AS profile_views,
        (
          SELECT count(*)::int FROM nuvtra_post_view pv
          JOIN nuvtra_post p ON p.id = pv.post_id
          WHERE p.author_id = ${currentUser.id}
            AND pv.created_at::date = days.day
        ) AS post_views
      FROM days
      ORDER BY days.day
    `);

    const growth = Array.from(growthRows).map((row) => ({
      date: row.date,
      followers: Number(row.followers),
      profileViews: Number(row.profile_views),
      postViews: Number(row.post_views),
    }));

    const totalViews = posts.reduce((sum, post) => sum + post.views, 0);
    const totalLikes = posts.reduce((sum, post) => sum + post.likes, 0);
    const totalComments = posts.reduce((sum, post) => sum + post.comments, 0);
    const totalBookmarks = posts.reduce((sum, post) => sum + post.bookmarks, 0);

    return NextResponse.json({
      totals: {
        followers: Number(followerCount?.value ?? 0),
        profileViews: Number(profileViewCount?.value ?? 0),
        posts: posts.length,
        publishedPosts: posts.filter((p) => p.status === "published").length,
        draftPosts: posts.filter((p) => p.status === "draft").length,
        scheduledPosts: posts.filter((p) => p.status === "scheduled").length,
        totalViews,
        totalLikes,
        totalComments,
        totalBookmarks,
        engagementRate:
          totalViews > 0
            ? Math.round(((totalLikes + totalComments) / totalViews) * 1000) /
              10
            : 0,
      },
      posts,
      growth,
    });
  } catch (error) {
    console.error("Error fetching creator analytics:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
