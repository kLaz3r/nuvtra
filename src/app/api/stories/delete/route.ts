import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "~/server/db";
import { stories } from "~/server/db/schema";
import { deleteManagedBlobs } from "~/server/blob-cleanup";
import { getUserFromRequest } from "~/server/session";

export async function POST(request: Request) {
  try {
    const currentUser = await getUserFromRequest(request);
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { storyId } = (await request.json()) as { storyId?: string };
    if (!storyId) {
      return NextResponse.json(
        { error: "Story ID is required" },
        { status: 400 },
      );
    }
    const deleted = await db
      .delete(stories)
      .where(
        and(eq(stories.id, storyId), eq(stories.authorId, currentUser.id)),
      )
      .returning();
    if (deleted.length === 0) {
      return NextResponse.json(
        { error: "Story not found or not owned by you" },
        { status: 404 },
      );
    }
    await deleteManagedBlobs(deleted.map((story) => story.imageUrl));
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting story:", error);
    return NextResponse.json(
      { error: "Failed to delete story" },
      { status: 500 },
    );
  }
}
