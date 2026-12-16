import { and, desc, eq, isNull, lt, or } from "drizzle-orm";
import { NextResponse } from "next/server";
import { decodeCursor, encodeCursor, parseLimit } from "~/lib/cursor";
import { db } from "~/server/db";
import { messages, notifications } from "~/server/db/schema";
import { isBlockedBetween } from "~/server/blocks";
import { getUserFromRequest } from "~/server/session";

type MessageCursor = { timestamp?: unknown; id?: unknown };

export async function GET(request: Request) {
  try {
    const currentUser = await getUserFromRequest(request);
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { searchParams } = new URL(request.url);
    const otherId = searchParams.get("userId");
    if (!otherId) {
      return NextResponse.json(
        { error: "User ID is required" },
        { status: 400 },
      );
    }
    if (await isBlockedBetween(currentUser.id, otherId)) {
      return NextResponse.json({ messages: [], nextCursor: null });
    }
    const limit = parseLimit(searchParams.get("limit"), 30, 100);
    const cursor = decodeCursor<MessageCursor>(searchParams.get("cursor"));

    const conversationFilter = or(
      and(
        eq(messages.senderId, currentUser.id),
        eq(messages.recipientId, otherId),
      ),
      and(
        eq(messages.senderId, otherId),
        eq(messages.recipientId, currentUser.id),
      ),
    )!;

    const conditions = [conversationFilter];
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
          lt(messages.createdAt, cursorDate),
          and(
            eq(messages.createdAt, cursorDate),
            lt(messages.id, cursor.id),
          ),
        )!,
      );
    }

    const rows = await db
      .select()
      .from(messages)
      .where(and(...conditions))
      .orderBy(desc(messages.createdAt), desc(messages.id))
      .limit(limit + 1);

    // Only write when there is something unread; polling must stay read-only otherwise.
    const unread = await db
      .select({ id: messages.id })
      .from(messages)
      .where(
        and(
          eq(messages.senderId, otherId),
          eq(messages.recipientId, currentUser.id),
          isNull(messages.readAt),
        ),
      )
      .limit(1);
    if (unread.length > 0) {
      await db
        .update(messages)
        .set({ readAt: new Date() })
        .where(
          and(
            eq(messages.senderId, otherId),
            eq(messages.recipientId, currentUser.id),
            isNull(messages.readAt),
          ),
        );

      await db
        .update(notifications)
        .set({ isRead: true })
        .where(
          and(
            eq(notifications.userId, currentUser.id),
            eq(notifications.createdById, otherId),
            eq(notifications.type, "MESSAGE"),
            eq(notifications.isRead, false),
          ),
        );
    }

    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const last = page[page.length - 1];
    const nextCursor =
      hasMore && last
        ? encodeCursor({
            timestamp: last.createdAt.toISOString(),
            id: last.id,
          })
        : null;

    return NextResponse.json({
      messages: page.reverse(),
      nextCursor,
    });
  } catch (error) {
    console.error("Error fetching messages:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
