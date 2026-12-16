import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "~/server/db";
import { getAdminFromRequest } from "~/server/admin";
import { getDbMetrics } from "~/server/db/monitor";

type ReportRow = {
  id: string;
  target_type: string;
  target_id: string;
  reason: string;
  details: string | null;
  status: string;
  created_at: string | Date;
  reporter_username: string;
  target_preview: string | null;
  target_moderation: string | null;
};

type UserRow = {
  id: string;
  name: string;
  username: string;
  email: string;
  verified: boolean;
  role: string;
  is_private: boolean;
  created_at: string | Date;
  deleted_at: string | Date | null;
  post_count: number;
  follower_count: number;
};

export async function GET(request: Request) {
  try {
    const admin = await getAdminFromRequest(request);
    if (!admin) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const [statsRow] = await db.execute<{
      users: number;
      posts: number;
      comments: number;
      open_reports: number;
      total_reports: number;
      blocks: number;
    }>(sql`
      SELECT
        (SELECT count(*)::int FROM nuvtra_user WHERE deleted_at IS NULL) AS users,
        (SELECT count(*)::int FROM nuvtra_post WHERE deleted_at IS NULL) AS posts,
        (SELECT count(*)::int FROM nuvtra_comment) AS comments,
        (SELECT count(*)::int FROM nuvtra_report WHERE status = 'open') AS open_reports,
        (SELECT count(*)::int FROM nuvtra_report) AS total_reports,
        (SELECT count(*)::int FROM nuvtra_block) AS blocks
    `);
    const reportRows = await db.execute<ReportRow>(sql`
      SELECT
        r.id,
        r.target_type::text AS target_type,
        r.target_id,
        r.reason,
        r.details,
        r.status::text AS status,
        r.created_at,
        rep.username AS reporter_username,
        CASE r.target_type
          WHEN 'POST' THEN (
            SELECT left(p.content, 140) FROM nuvtra_post p
            WHERE p.id::text = r.target_id
          )
          WHEN 'COMMENT' THEN (
            SELECT left(c.content, 140) FROM nuvtra_comment c
            WHERE c.id::text = r.target_id
          )
          ELSE (
            SELECT u.username FROM nuvtra_user u WHERE u.id = r.target_id
          )
        END AS target_preview,
        CASE r.target_type
          WHEN 'POST' THEN (
            SELECT p.moderation_status::text FROM nuvtra_post p
            WHERE p.id::text = r.target_id
          )
          WHEN 'COMMENT' THEN (
            SELECT c.moderation_status::text FROM nuvtra_comment c
            WHERE c.id::text = r.target_id
          )
          ELSE NULL
        END AS target_moderation
      FROM nuvtra_report r
      JOIN nuvtra_user rep ON rep.id = r.reporter_id
      ORDER BY (r.status = 'open') DESC, r.created_at DESC
      LIMIT 100
    `);
    const userRows = await db.execute<UserRow>(sql`
      SELECT
        u.id,
        u.name,
        u.username,
        u.email,
        u.verified,
        u.role,
        u.is_private,
        u.created_at,
        u.deleted_at,
        (SELECT count(*)::int FROM nuvtra_post p
          WHERE p.author_id = u.id AND p.deleted_at IS NULL) AS post_count,
        (SELECT count(*)::int FROM nuvtra_follow f
          WHERE f.following_id = u.id) AS follower_count
      FROM nuvtra_user u
      ORDER BY (u.deleted_at IS NOT NULL), u.created_at DESC
      LIMIT 100
    `);
    const reports = Array.from(reportRows).map((row) => ({
      id: row.id,
      targetType: row.target_type,
      targetId: row.target_id,
      reason: row.reason,
      details: row.details,
      status: row.status,
      createdAt: new Date(row.created_at).toISOString(),
      reporterUsername: row.reporter_username,
      targetPreview: row.target_preview,
      targetModeration: row.target_moderation,
    }));
    const users = Array.from(userRows).map((row) => ({
      id: row.id,
      name: row.name,
      username: row.username,
      email: row.email,
      verified: Boolean(row.verified),
      role: row.role,
      isPrivate: Boolean(row.is_private),
      createdAt: new Date(row.created_at).toISOString(),
      deletedAt: row.deleted_at
        ? new Date(row.deleted_at).toISOString()
        : null,
      postCount: Number(row.post_count),
      followerCount: Number(row.follower_count),
    }));
    return NextResponse.json({
      stats: {
        users: Number(statsRow?.users ?? 0),
        posts: Number(statsRow?.posts ?? 0),
        comments: Number(statsRow?.comments ?? 0),
        openReports: Number(statsRow?.open_reports ?? 0),
        totalReports: Number(statsRow?.total_reports ?? 0),
        blocks: Number(statsRow?.blocks ?? 0),
      },
      reports,
      users,
      db: getDbMetrics(),
    });
  } catch (error) {
    console.error("Error loading admin overview:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
