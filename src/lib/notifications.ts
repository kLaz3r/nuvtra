import { and, eq } from "drizzle-orm";
import { db } from "~/server/db";
import { notifications } from "~/server/db/schema";
import type { NotificationType } from "~/types";

export async function createNotification({
  type,
  userId,
  createdById,
  message,
  postId,
}: {
  type: NotificationType;
  userId: string;
  createdById: string;
  message: string;
  postId?: string;
}) {
  try {
    await db
      .insert(notifications)
      .values({
        type,
        userId,
        createdById,
        message,
        postId,
      })
      .onConflictDoNothing();
  } catch (error) {
    // Notification failures must not roll back the underlying action.
    console.error("Error creating notification:", error);
  }
}

export async function getUnreadNotifications(userId: string) {
  return db.query.notifications.findMany({
    where: and(
      eq(notifications.userId, userId),
      eq(notifications.isRead, false),
    ),
    columns: {
      id: true,
      type: true,
      message: true,
      isRead: true,
      timestamp: true,
      postId: true,
    },
    with: {
      creator: {
        columns: {
          id: true,
          name: true,
          username: true,
          avatar: true,
        },
      },
    },
    orderBy: (notifications, { desc }) => [desc(notifications.timestamp)],
  });
}

export async function createMessageNotification({
  userId,
  createdById,
  message,
}: {
  userId: string;
  createdById: string;
  message: string;
}) {
  try {
    const existing = await db.query.notifications.findFirst({
      where: and(
        eq(notifications.userId, userId),
        eq(notifications.createdById, createdById),
        eq(notifications.type, "MESSAGE"),
        eq(notifications.isRead, false),
      ),
      columns: { id: true },
    });
    if (existing) {
      await db
        .update(notifications)
        .set({ message, timestamp: new Date() })
        .where(eq(notifications.id, existing.id));
      return;
    }
    await db.insert(notifications).values({
      type: "MESSAGE",
      userId,
      createdById,
      message,
    });
  } catch (error) {
    // Notification failures must not roll back the message.
    console.error("Error creating message notification:", error);
  }
}
