import { and, desc, gt } from "drizzle-orm";
import { NextResponse } from "next/server";
import { isAllowedMediaUrl } from "~/lib/validation";
import { db } from "~/server/db";
import { stories } from "~/server/db/schema";
import { getUserFromRequest } from "~/server/session";
import { getAuthorVisibilityFilter } from "~/server/visibility";

export async function GET(request: Request) {
  try {
    const currentUser = await getUserFromRequest(request);
    const viewerId = currentUser?.id ?? null;
    const rows = await db.query.stories.findMany({
      where: and(
        gt(stories.expiresAt, new Date()),
        getAuthorVisibilityFilter(viewerId, stories.authorId),
      ),
      with: {
        author: {
          columns: {
            id: true,
            name: true,
            username: true,
            avatar: true,
            verified: true,
          },
        },
      },
      orderBy: [desc(stories.createdAt)],
      limit: 50,
    });
    return NextResponse.json({ stories: rows });
  } catch (error) {
    console.error("Error fetching stories:", error);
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
    const { imageUrl, caption } = (await request.json()) as {
      imageUrl?: string;
      caption?: string;
    };
    if (!imageUrl || !isAllowedMediaUrl(imageUrl)) {
      return NextResponse.json(
        { error: "A valid image URL is required" },
        { status: 400 },
      );
    }
    const cleanCaption = caption?.trim() ?? "";
    if (cleanCaption.length > 300) {
      return NextResponse.json(
        { error: "Caption must be 300 characters or less" },
        { status: 400 },
      );
    }
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const [story] = await db
      .insert(stories)
      .values({
        authorId: currentUser.id,
        imageUrl,
        caption: cleanCaption || null,
        expiresAt,
      })
      .returning();
    return NextResponse.json({ story }, { status: 201 });
  } catch (error) {
    console.error("Error creating story:", error);
    return NextResponse.json(
      { error: "Failed to create story" },
      { status: 500 },
    );
  }
}
