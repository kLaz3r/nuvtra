import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "~/server/db";
import { collections } from "~/server/db/schema";
import { getUserFromRequest } from "~/server/session";

export async function POST(request: Request) {
  try {
    const currentUser = await getUserFromRequest(request);
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { collectionId } = (await request.json()) as {
      collectionId?: string;
    };
    if (!collectionId) {
      return NextResponse.json(
        { error: "Collection ID is required" },
        { status: 400 },
      );
    }
    const deleted = await db
      .delete(collections)
      .where(
        and(
          eq(collections.id, collectionId),
          eq(collections.userId, currentUser.id),
        ),
      )
      .returning();
    if (deleted.length === 0) {
      return NextResponse.json(
        { error: "Collection not found or not owned by you" },
        { status: 404 },
      );
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting collection:", error);
    return NextResponse.json(
      { error: "Failed to delete collection" },
      { status: 500 },
    );
  }
}
