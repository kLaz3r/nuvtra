import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "~/server/db";
import { comments, posts } from "~/server/db/schema";
import { getAdminFromRequest } from "~/server/admin";

const STATUSES = ["visible", "pending", "hidden", "removed"] as const;

export async function POST(request: Request) {
  try {
    const admin = await getAdminFromRequest(request);
    if (!admin) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const { targetType, targetId, moderationStatus } = (await request.json()) as {
      targetType?: "POST" | "COMMENT";
      targetId?: string;
      moderationStatus?: (typeof STATUSES)[number];
    };
    if (
      !targetId ||
      !moderationStatus ||
      !STATUSES.includes(moderationStatus) ||
      !targetType ||
      !["POST", "COMMENT"].includes(targetType)
    ) {
      return NextResponse.json(
        { error: "Invalid moderation request" },
        { status: 400 },
      );
    }
    if (targetType === "POST") {
      const updated = await db
        .update(posts)
        .set({ moderationStatus })
        .where(eq(posts.id, targetId))
        .returning({ id: posts.id });
      if (updated.length === 0) {
        return NextResponse.json({ error: "Post not found" }, { status: 404 });
      }
    } else {
      const updated = await db
        .update(comments)
        .set({ moderationStatus })
        .where(eq(comments.id, targetId))
        .returning({ id: comments.id });
      if (updated.length === 0) {
        return NextResponse.json(
          { error: "Comment not found" },
          { status: 404 },
        );
      }
    }
    return NextResponse.json({ success: true, moderationStatus });
  } catch (error) {
    console.error("Error moderating content:", error);
    return NextResponse.json(
      { error: "Failed to moderate content" },
      { status: 500 },
    );
  }
}
