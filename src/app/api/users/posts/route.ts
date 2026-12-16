import { and, eq, isNull } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "~/server/db";
import { users } from "~/server/db/schema";
import { getProfilePosts } from "~/server/profile-posts";
import { getUserFromRequest } from "~/server/session";
import { canViewAuthorContent } from "~/server/visibility";

export async function GET(request: Request) {
  try {
    const currentUser = await getUserFromRequest(request);
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("userId");
    if (!userId) {
      return NextResponse.json(
        { error: "User ID is required" },
        { status: 400 },
      );
    }
    const target = await db.query.users.findFirst({
      where: and(eq(users.id, userId), isNull(users.deletedAt)),
      columns: { id: true },
    });
    if (!target) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }
    const canView = await canViewAuthorContent(currentUser.id, target.id);
    if (!canView) {
      return NextResponse.json({ error: "Post not found" }, { status: 404 });
    }
    try {
      const page = await getProfilePosts({
        authorId: target.id,
        viewerId: currentUser.id,
        cursor: searchParams.get("cursor"),
        limit: searchParams.get("limit")
          ? Number(searchParams.get("limit"))
          : undefined,
      });
      return NextResponse.json(page);
    } catch {
      return NextResponse.json({ error: "Invalid cursor" }, { status: 400 });
    }
  } catch (error) {
    console.error("Error fetching user posts:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
