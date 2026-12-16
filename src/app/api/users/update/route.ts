import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "~/server/db";
import { users } from "~/server/db/schema";
import { isUniqueViolation } from "~/lib/db-errors";
import { getUserFromRequest } from "~/server/session";

type UserData = {
  username: string;
  email: string;
  bio?: string | null;
  avatar?: string | null;
  location?: string | null;
  isPrivate?: boolean;
};

export async function POST(request: Request) {
  try {
    const currentUser = await getUserFromRequest(request);
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userData = (await request.json()) as UserData;

    if (!userData.username || !userData.email) {
      return NextResponse.json(
        { error: "Username and email are required" },
        { status: 400 },
      );
    }

    const updatedUser = await db
      .update(users)
      .set({
        name: userData.username,
        username: userData.username,
        email: userData.email,
        bio: userData.bio ?? null,
        avatar: userData.avatar ?? null,
        location: userData.location ?? null,
        ...(userData.isPrivate !== undefined
          ? { isPrivate: Boolean(userData.isPrivate) }
          : {}),
        updatedAt: new Date(),
      })
      .where(eq(users.id, currentUser.id))
      .returning();

    if (updatedUser.length === 0) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    return NextResponse.json({
      message: "User updated successfully",
      user: updatedUser[0],
    });
  } catch (error: unknown) {
    if (isUniqueViolation(error)) {
      return NextResponse.json(
        { error: "Username or email already exists" },
        { status: 409 },
      );
    }

    console.error("Error updating user:", error);
    return NextResponse.json(
      { error: "Failed to update user" },
      { status: 500 },
    );
  }
}
