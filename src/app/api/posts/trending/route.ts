import { sql } from "drizzle-orm";
import { unstable_cache } from "next/cache";
import { NextResponse } from "next/server";
import { parseLimit } from "~/lib/cursor";
import { db } from "~/server/db";
import { getUserFromRequest } from "~/server/session";
import { getAuthorVisibilityFilter } from "~/server/visibility";

async function queryTrending(
  viewerId: string | null,
  limit: number,
): Promise<{ tag: string; count: number }[]> {
  const visibility = getAuthorVisibilityFilter(
    viewerId,
    sql`p.author_id`,
  );
  const rows = await db.execute<{ tag: string; count: number }>(sql`
    SELECT tag, count(*)::int AS count
    FROM (
      SELECT unnest(p.hashtags) AS tag
      FROM nuvtra_post p
      WHERE p.timestamp > now() - interval '30 days'
        AND p.status = 'published'
        AND p.moderation_status = 'visible'
        AND p.deleted_at IS NULL
        AND ${visibility}
    ) trending
    WHERE tag <> ''
    GROUP BY tag
    ORDER BY count DESC, tag ASC
    LIMIT ${limit}
  `);
  return Array.from(rows).map((row) => ({
    tag: String(row.tag),
    count: Number(row.count),
  }));
}

const getPublicTrending = unstable_cache(
  async (limit: number) => queryTrending(null, limit),
  ["trending-public"],
  { revalidate: 60, tags: ["trending"] },
);

export async function GET(request: Request) {
  try {
    const currentUser = await getUserFromRequest(request);
    const viewerId = currentUser?.id ?? null;
    const { searchParams } = new URL(request.url);
    const limit = parseLimit(searchParams.get("limit"), 8, 20);
    const topics = viewerId
      ? await queryTrending(viewerId, limit)
      : await getPublicTrending(limit);
    return NextResponse.json(
      { topics },
      {
        headers: viewerId
          ? { "Cache-Control": "private, no-store" }
          : {
              "Cache-Control": "public, s-maxage=60, stale-while-revalidate=120",
            },
      },
    );
  } catch (error) {
    console.error("Error fetching trending topics:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
