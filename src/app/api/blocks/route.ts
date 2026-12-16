import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "~/server/db";
import { blocks } from "~/server/db/schema";
import { enforceRateLimit } from "~/server/rate-limit";
import { getUserFromRequest } from "~/server/session";

export async function GET(request: Request) {
  try {
    const currentUser = await getUserFromRequest(request);
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const rows = await db.query.blocks.findMany({
      where: (blocks, { eq }) => eq(blocks.blockerId, currentUser.id),
      with: {
        blocked: {
          columns: { id: true, name: true, username: true, avatar: true },
        },
      },
    });
    return NextResponse.json({ blocks: rows });
  } catch (error) {
    console.error("Error fetching blocks:", error);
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
    const limited = await enforceRateLimit({
      request,
      scope: "blocks:update",
      identifier: currentUser.id,
      limit: 60,
      windowSeconds: 600,
    });
    if (limited) return limited;
    const { userId, blocked = true } = (await request.json()) as {
      userId?: string;
      blocked?: boolean;
    };
    if (!userId) {
      return NextResponse.json(
        { error: "User ID is required" },
        { status: 400 },
      );
    }
    if (userId === currentUser.id) {
      return NextResponse.json(
        { error: "Cannot block yourself" },
        { status: 400 },
      );
    }
    if (blocked) {
      const target = await db.query.users.findFirst({
        where: (users, { eq }) => eq(users.id, userId),
      });
      if (!target) {
        return NextResponse.json({ error: "User not found" }, { status: 404 });
      }
      await db
        .insert(blocks)
        .values({ blockerId: currentUser.id, blockedId: userId })
        .onConflictDoNothing();
    } else {
      await db
        .delete(blocks)
        .where(
          and(
            eq(blocks.blockerId, currentUser.id),
            eq(blocks.blockedId, userId),
          ),
        );
    }
    return NextResponse.json({ blocked });
  } catch (error) {
    console.error("Error updating block:", error);
    return NextResponse.json(
      { error: "Failed to update block" },
      { status: 500 },
    );
  }
}
