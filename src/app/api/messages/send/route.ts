import { NextResponse } from "next/server";
import { db } from "~/server/db";
import { messages } from "~/server/db/schema";
import { isBlockedBetween } from "~/server/blocks";
import { getUserFromRequest } from "~/server/session";

export async function POST(request: Request) {
  try {
    const currentUser = await getUserFromRequest(request);
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { recipientId, content } = (await request.json()) as {
      recipientId?: string;
      content?: string;
    };
    const text = content?.trim();
    if (!recipientId || !text) {
      return NextResponse.json(
        { error: "Recipient and message are required" },
        { status: 400 },
      );
    }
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
    if (text.length > 2000) {
      return NextResponse.json(
        { error: "Message must be 2000 characters or less" },
        { status: 400 },
      );
    }
    const recipient = await db.query.users.findFirst({
      where: (users, { eq }) => eq(users.id, recipientId),
    });
    if (!recipient) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }
    const [message] = await db
      .insert(messages)
      .values({
        senderId: currentUser.id,
        recipientId,
        content: text,
      })
      .returning();
    return NextResponse.json({ message }, { status: 201 });
  } catch (error) {
    console.error("Error sending message:", error);
    return NextResponse.json(
      { error: "Failed to send message" },
      { status: 500 },
    );
  }
}
