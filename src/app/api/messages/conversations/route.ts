import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "~/server/db";
import { getUserFromRequest } from "~/server/session";

type ConversationRow = {
  other_id: string;
  name: string;
  username: string;
  avatar: string | null;
  location: string | null;
  verified: boolean;
  content: string;
  created_at: string;
  unread: number;
};

export async function GET(request: Request) {
  try {
    const currentUser = await getUserFromRequest(request);
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const rows = await db.execute<ConversationRow>(sql`
      WITH conversation_messages AS (
        SELECT
          CASE WHEN sender_id = ${currentUser.id} THEN recipient_id ELSE sender_id END AS other_id,
          content,
          created_at
        FROM nuvtra_message
        WHERE sender_id = ${currentUser.id} OR recipient_id = ${currentUser.id}
      ),
      latest AS (
        SELECT DISTINCT ON (other_id) other_id, content, created_at
        FROM conversation_messages
        ORDER BY other_id, created_at DESC
      )
      SELECT
        latest.other_id,
        u.name,
        u.username,
        u.avatar,
        u.location,
        u.verified,
        latest.content,
        latest.created_at,
        (
          SELECT count(*)::int FROM nuvtra_message unread
          WHERE unread.sender_id = latest.other_id
            AND unread.recipient_id = ${currentUser.id}
            AND unread.read_at IS NULL
        ) AS unread
      FROM latest
      JOIN nuvtra_user u ON u.id = latest.other_id
      WHERE u.deleted_at IS NULL
        AND NOT EXISTS (
          SELECT 1 FROM nuvtra_block b
          WHERE (b.blocker_id = ${currentUser.id} AND b.blocked_id = latest.other_id)
             OR (b.blocker_id = latest.other_id AND b.blocked_id = ${currentUser.id})
        )
      ORDER BY latest.created_at DESC
      LIMIT 50
    `);
    const conversations = Array.from(rows).map((row) => ({
      userId: row.other_id,
      name: row.name,
      username: row.username,
      avatar: row.avatar,
      location: row.location,
      verified: row.verified,
      lastMessage: row.content,
      lastMessageAt: row.created_at,
      unread: Number(row.unread),
    }));
    return NextResponse.json({ conversations });
  } catch (error) {
    console.error("Error fetching conversations:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
