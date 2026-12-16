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
