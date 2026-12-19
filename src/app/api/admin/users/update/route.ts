import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "~/server/db";
import { sessions, users } from "~/server/db/schema";
import { getAdminFromRequest } from "~/server/admin";
import { invalidateProfileCache } from "~/server/profiles";

export async function POST(request: Request) {
  try {
    const admin = await getAdminFromRequest(request);
    if (!admin) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const { userId, verified, role, delete: softDelete, restore } =
      (await request.json()) as {
        userId?: string;
        verified?: boolean;
        role?: "user" | "admin";
        delete?: boolean;
        restore?: boolean;
      };
    if (!userId) {
      return NextResponse.json(
        { error: "User ID is required" },
        { status: 400 },
      );
    }
    if (role !== undefined && !["user", "admin"].includes(role)) {
      return NextResponse.json({ error: "Invalid role" }, { status: 400 });
    }
    if (userId === admin.id) {
      if (role === "user" || softDelete) {
        return NextResponse.json(
          { error: "You cannot demote or delete your own admin account" },
          { status: 400 },
        );
      }
    }
    const updates: {
      verified?: boolean;
      role?: string;
      deletedAt?: Date | null;
    } = {};
    if (verified !== undefined) updates.verified = Boolean(verified);
    if (role !== undefined) updates.role = role;
    if (softDelete) updates.deletedAt = new Date();
    if (restore) updates.deletedAt = null;
    if (Object.keys(updates).length === 0) {
      return NextResponse.json(
        { error: "No updates supplied" },
        { status: 400 },
      );
    }
    const updated = await db
      .update(users)
      .set(updates)
      .where(eq(users.id, userId))
      .returning({
        id: users.id,
        username: users.username,
        verified: users.verified,
        role: users.role,
        deletedAt: users.deletedAt,
      });
    const updatedUser = updated[0];
    if (!updatedUser) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }
    if (softDelete) {
      await db.delete(sessions).where(eq(sessions.userId, userId));
    }
    invalidateProfileCache(updatedUser.id, updatedUser.username);
    return NextResponse.json({ user: updatedUser });
  } catch (error) {
    console.error("Error updating user:", error);
    return NextResponse.json(
      { error: "Failed to update user" },
      { status: 500 },
    );
  }
}
