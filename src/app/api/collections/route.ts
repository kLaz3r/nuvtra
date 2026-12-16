import { count, eq, inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "~/server/db";
import { collectionPosts, collections } from "~/server/db/schema";
import { isUniqueViolation } from "~/lib/db-errors";
import { getUserFromRequest } from "~/server/session";

export async function GET(request: Request) {
  try {
    const currentUser = await getUserFromRequest(request);
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const rows = await db
      .select({
        id: collections.id,
        name: collections.name,
        createdAt: collections.createdAt,
      })
      .from(collections)
      .where(eq(collections.userId, currentUser.id))
      .orderBy(collections.createdAt);
    const ids = rows.map((row) => row.id);
    const counts =
      ids.length > 0
        ? await db
            .select({
              collectionId: collectionPosts.collectionId,
              value: count(),
            })
            .from(collectionPosts)
            .where(inArray(collectionPosts.collectionId, ids))
            .groupBy(collectionPosts.collectionId)
        : [];
    const countMap = new Map(
      counts.map((row) => [row.collectionId, Number(row.value)]),
    );
    return NextResponse.json({
      collections: rows.map((row) => ({
        ...row,
        itemCount: countMap.get(row.id) ?? 0,
      })),
    });
  } catch (error) {
    console.error("Error fetching collections:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const currentUser = await getUserFromRequest(request);
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { name } = (await request.json()) as { name?: string };
    const cleanName = name?.trim();
    if (!cleanName || cleanName.length > 50) {
      return NextResponse.json(
        { error: "Collection name must be 1-50 characters" },
        { status: 400 },
      );
    }
    const [collection] = await db
      .insert(collections)
      .values({ userId: currentUser.id, name: cleanName })
      .returning();
    return NextResponse.json({ collection }, { status: 201 });
  } catch (error) {
    if (isUniqueViolation(error)) {
      return NextResponse.json(
        { error: "You already have a collection with this name" },
        { status: 409 },
      );
    }
    console.error("Error creating collection:", error);
    return NextResponse.json(
      { error: "Failed to create collection" },
      { status: 500 },
    );
  }
}
