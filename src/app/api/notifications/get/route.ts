import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "~/server/db";
import { notifications } from "~/server/db/schema";
import { getUserFromRequest } from "~/server/session";

export async function POST(request: Request) {
  try {
    const currentUser = await getUserFromRequest(request);
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const unreadNotifications = await db.query.notifications.findMany({
      where: and(
        eq(notifications.userId, currentUser.id),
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

    return NextResponse.json(unreadNotifications);
  } catch (error) {
    console.error(error);
    return new Response(
      JSON.stringify({ error: "Failed to fetch notifications" }),
      {
        status: 500,
      },
    );
  }
}
