import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { parseLimit } from "~/lib/cursor";
import { db } from "~/server/db";
import { getUserFromRequest } from "~/server/session";

type SuggestionRow = {
  id: string;
  name: string;
  username: string;
  avatar: string | null;
  bio: string | null;
  location: string | null;
  verified: boolean;
  followers: number;
  mutual: number;
};

export async function GET(request: Request) {
  try {
    const currentUser = await getUserFromRequest(request);
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { searchParams } = new URL(request.url);
    const limit = parseLimit(searchParams.get("limit"), 5, 20);
    const rows = await db.execute<SuggestionRow>(sql`
      SELECT
        u.id,
        u.name,
        u.username,
        u.avatar,
        u.bio,
        u.location,
        u.verified,
        (SELECT count(*)::int FROM nuvtra_follow f WHERE f.following_id = u.id) AS followers,
        (
          SELECT count(*)::int
          FROM nuvtra_follow mf
          JOIN nuvtra_follow me ON me.following_id = mf.follower_id
          WHERE mf.following_id = u.id AND me.follower_id = ${currentUser.id}
        ) AS mutual
      FROM nuvtra_user u
      WHERE u.id <> ${currentUser.id}
        AND NOT EXISTS (
          SELECT 1 FROM nuvtra_follow x
          WHERE x.follower_id = ${currentUser.id} AND x.following_id = u.id
        )
        AND NOT EXISTS (
          SELECT 1 FROM nuvtra_block b
          WHERE (b.blocker_id = ${currentUser.id} AND b.blocked_id = u.id)
             OR (b.blocker_id = u.id AND b.blocked_id = ${currentUser.id})
        )
      ORDER BY mutual DESC, followers DESC, u.created_at DESC
      LIMIT ${limit}
    `);
    const suggestions = Array.from(rows).map((row) => ({
      id: row.id,
      name: row.name,
      username: row.username,
      avatar: row.avatar,
      bio: row.bio,
      location: row.location,
      verified: row.verified,
      followers: Number(row.followers),
      mutual: Number(row.mutual),
    }));
    return NextResponse.json({ suggestions });
  } catch (error) {
    console.error("Error fetching follow suggestions:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
