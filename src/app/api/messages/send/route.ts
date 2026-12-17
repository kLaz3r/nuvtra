import { and, eq, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { createMessageNotification } from "~/lib/notifications";
import { getDisplayName } from "~/lib/user";
import { firstZodError, messageSendSchema } from "~/lib/validation";
import { db } from "~/server/db";
import { follows, messages, users } from "~/server/db/schema";
import { isBlockedBetween } from "~/server/blocks";
import { enforceRateLimit } from "~/server/rate-limit";
import { getUserFromRequest } from "~/server/session";

export async function POST(request: Request) {
  try {
    const currentUser = await getUserFromRequest(request);
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const limited = await enforceRateLimit({
      request,
      scope: "messages:send",
      identifier: currentUser.id,
      limit: 60,
      windowSeconds: 600,
    });
    if (limited) return limited;

    const parsed = messageSendSchema.safeParse(
      await request.json().catch(() => null),
    );
    if (!parsed.success) {
      return NextResponse.json(
        { error: firstZodError(parsed.error) },
        { status: 400 },
      );
    }
    const { recipientId, content: text } = parsed.data;
    if (recipientId === currentUser.id) {
      return NextResponse.json(
        { error: "Cannot message yourself" },
        { status: 400 },
      );
    }
    if (await isBlockedBetween(currentUser.id, recipientId)) {
      return NextResponse.json(
        { error: "Messaging is unavailable between these accounts" },
        { status: 403 },
      );
    }
    const recipient = await db.query.users.findFirst({
      where: and(eq(users.id, recipientId), isNull(users.deletedAt)),
      columns: { id: true, isPrivate: true },
    });
    if (!recipient) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }
    if (recipient.isPrivate) {
      const follow = await db.query.follows.findFirst({
        where: and(
          eq(follows.followerId, currentUser.id),
          eq(follows.followingId, recipientId),
        ),
        columns: { id: true },
      });
      if (!follow) {
        return NextResponse.json(
          { error: "Messaging is unavailable for this account" },
          { status: 403 },
        );
      }
    }
    const [message] = await db
      .insert(messages)
      .values({
        senderId: currentUser.id,
        recipientId,
        content: text,
      })
      .returning();
    if (message) {
      const senderName = getDisplayName(currentUser.name, currentUser.username);
      const preview = text.length > 80 ? `${text.slice(0, 80)}…` : text;
      await createMessageNotification({
        userId: recipientId,
        createdById: currentUser.id,
        message: `${senderName} ți-a trimis un mesaj: ${preview}`,
      });
    }
    return NextResponse.json({ message }, { status: 201 });
  } catch (error) {
    console.error("Error sending message:", error);
    return NextResponse.json(
      { error: "Failed to send message" },
      { status: 500 },
    );
  }
}
