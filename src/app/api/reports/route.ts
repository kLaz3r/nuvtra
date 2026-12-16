import { NextResponse } from "next/server";
import { isUniqueViolation } from "~/lib/db-errors";
import { db } from "~/server/db";
import { reports } from "~/server/db/schema";
import { getUserFromRequest } from "~/server/session";

type ReportBody = {
  targetType?: "POST" | "COMMENT" | "USER";
  targetId?: string;
  reason?: string;
  details?: string;
};

export async function POST(request: Request) {
  try {
    const currentUser = await getUserFromRequest(request);
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const body = (await request.json()) as ReportBody;
    const targetType = body.targetType;
    const targetId = body.targetId?.trim();
    const reason = body.reason?.trim();
    const trimmedDetails = body.details?.trim() ?? "";
    const details = trimmedDetails === "" ? null : trimmedDetails;
    if (
      !targetId ||
      !reason ||
      !targetType ||
      !["POST", "COMMENT", "USER"].includes(targetType)
    ) {
      return NextResponse.json(
        { error: "Valid target and reason are required" },
        { status: 400 },
      );
    }
    if (reason.length > 100) {
      return NextResponse.json(
        { error: "Reason must be 100 characters or less" },
        { status: 400 },
      );
    }
    if (details && details.length > 1000) {
      return NextResponse.json(
        { error: "Details must be 1000 characters or less" },
        { status: 400 },
      );
    }
    if (targetType === "POST") {
      const post = await db.query.posts.findFirst({
        where: (posts, { eq }) => eq(posts.id, targetId),
      });
      if (!post) {
        return NextResponse.json({ error: "Post not found" }, { status: 404 });
      }
    } else if (targetType === "COMMENT") {
      const comment = await db.query.comments.findFirst({
        where: (comments, { eq }) => eq(comments.id, targetId),
      });
      if (!comment) {
        return NextResponse.json(
          { error: "Comment not found" },
          { status: 404 },
        );
      }
    } else {
      const user = await db.query.users.findFirst({
        where: (users, { eq }) => eq(users.id, targetId),
      });
      if (!user) {
        return NextResponse.json({ error: "User not found" }, { status: 404 });
      }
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
