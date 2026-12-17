import { NextResponse } from "next/server";
import { isUniqueViolation } from "~/lib/db-errors";
import { firstZodError, reportSchema } from "~/lib/validation";
import { db } from "~/server/db";
import { reports } from "~/server/db/schema";
import { enforceRateLimit } from "~/server/rate-limit";
import { getUserFromRequest } from "~/server/session";

export async function POST(request: Request) {
  try {
    const currentUser = await getUserFromRequest(request);
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const limited = await enforceRateLimit({
      request,
      scope: "reports:create",
      identifier: currentUser.id,
      limit: 10,
      windowSeconds: 3600,
    });
    if (limited) return limited;

    const parsed = reportSchema.safeParse(
      await request.json().catch(() => null),
    );
    if (!parsed.success) {
      return NextResponse.json(
        { error: firstZodError(parsed.error) },
        { status: 400 },
      );
    }
    const { targetType, targetId, reason } = parsed.data;
    const details = parsed.data.details ? parsed.data.details : null;

    let targetAuthorId: string;
    if (targetType === "POST") {
      const post = await db.query.posts.findFirst({
        where: (posts, { eq }) => eq(posts.id, targetId),
        columns: { id: true, authorId: true },
      });
      if (!post) {
        return NextResponse.json({ error: "Post not found" }, { status: 404 });
      }
      targetAuthorId = post.authorId;
    } else if (targetType === "COMMENT") {
      const comment = await db.query.comments.findFirst({
        where: (comments, { eq }) => eq(comments.id, targetId),
        columns: { id: true, authorId: true },
      });
      if (!comment) {
        return NextResponse.json(
          { error: "Comment not found" },
          { status: 404 },
        );
      }
      targetAuthorId = comment.authorId;
    } else {
      const user = await db.query.users.findFirst({
        where: (users, { eq }) => eq(users.id, targetId),
        columns: { id: true },
      });
      if (!user) {
        return NextResponse.json({ error: "User not found" }, { status: 404 });
      }
      targetAuthorId = user.id;
    }
    if (targetAuthorId === currentUser.id) {
      return NextResponse.json(
        { error: "You cannot report your own content" },
        { status: 400 },
      );
    }
    const [report] = await db
      .insert(reports)
      .values({
        reporterId: currentUser.id,
        targetType,
        targetId,
        reason,
        details,
      })
      .returning();
    return NextResponse.json({ report }, { status: 201 });
  } catch (error) {
    if (isUniqueViolation(error)) {
      return NextResponse.json(
        { error: "You already reported this item" },
        { status: 409 },
      );
    }
    console.error("Error creating report:", error);
    return NextResponse.json(
      { error: "Failed to create report" },
      { status: 500 },
    );
  }
}
