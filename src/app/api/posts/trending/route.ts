import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { parseLimit } from "~/lib/cursor";
import { db } from "~/server/db";
import { getUserFromRequest } from "~/server/session";

export async function GET(request: Request) {
  try {
    const currentUser = await getUserFromRequest(request);
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { searchParams } = new URL(request.url);
    const limit = parseLimit(searchParams.get("limit"), 8, 20);
    const rows = await db.execute<{ tag: string; count: number }>(sql`
      SELECT tag, count(*)::int AS count
      FROM (
        SELECT unnest(hashtags) AS tag
        FROM nuvtra_post
        WHERE timestamp > now() - interval '30 days'
          AND status = 'published'
          AND moderation_status = 'visible'
          AND deleted_at IS NULL
      ) trending
      WHERE tag <> ''
      GROUP BY tag
      ORDER BY count DESC, tag ASC
      LIMIT ${limit}
    `);
    const topics = Array.from(rows).map((row) => ({
      tag: String(row.tag),
      count: Number(row.count),
    }));
    return NextResponse.json({ topics });
  } catch (error) {
    console.error("Error fetching trending topics:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
