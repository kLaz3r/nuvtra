import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "~/server/db";
import { users } from "~/server/db/schema";
import { isUniqueViolation } from "~/lib/db-errors";
import { resolveCountryCode } from "~/lib/countries";
import { firstZodError, userUpdateSchema } from "~/lib/validation";
import { deleteManagedBlobs } from "~/server/blob-cleanup";
import { invalidateProfileCache } from "~/server/profiles";
import { enforceRateLimit } from "~/server/rate-limit";
import { toSelfUser } from "~/server/users";
import { getUserFromRequest } from "~/server/session";

const TWO_WEEKS_MS = 14 * 24 * 60 * 60 * 1000;

export async function POST(request: Request) {
  try {
    const currentUser = await getUserFromRequest(request);
    if (!currentUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const limited = await enforceRateLimit({
      request,
      scope: "users:update",
      identifier: currentUser.id,
      limit: 30,
      windowSeconds: 3600,
    });
    if (limited) return limited;

    const parsed = userUpdateSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: firstZodError(parsed.error) },
        { status: 400 },
      );
    }
    const userData = parsed.data;

    const existing = await db.query.users.findFirst({
      where: eq(users.id, currentUser.id),
      columns: {
        id: true,
        name: true,
        username: true,
        email: true,
        nameChangedAt: true,
        avatar: true,
      },
    });
    if (!existing) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    if (
      userData.username !== undefined &&
      userData.username.trim().toLowerCase() !== existing.username.toLowerCase()
    ) {
      return NextResponse.json(
        { error: "Handle-ul nu poate fi schimbat." },
        { status: 400 },
      );
    }

    if (
      userData.email !== undefined &&
      userData.email.trim().toLowerCase() !== existing.email.toLowerCase()
    ) {
      return NextResponse.json(
        { error: "Emailul nu poate fi schimbat." },
        { status: 400 },
      );
    }

    const updates: Partial<typeof users.$inferInsert> = {
      updatedAt: new Date(),
    };
    let oldAvatarToDelete: string | null = null;

    if (userData.name !== undefined) {
      const displayName = userData.name;
      if (displayName !== existing.name) {
        const now = Date.now();
        if (
          existing.nameChangedAt &&
          now - existing.nameChangedAt.getTime() < TWO_WEEKS_MS
        ) {
          const nextAllowedAt = new Date(
            existing.nameChangedAt.getTime() + TWO_WEEKS_MS,
          );
          return NextResponse.json(
            {
              error:
                "Numele afișat poate fi schimbat o dată la două săptămâni.",
              nextAllowedAt: nextAllowedAt.toISOString(),
            },
            { status: 429 },
          );
        }
        updates.name = displayName;
        updates.nameChangedAt = new Date(now);
      }
    }

    if (userData.bio !== undefined) {
      const bio = userData.bio?.trim() ?? "";
      updates.bio = bio.length > 0 ? bio : null;
    }
    if (userData.avatar !== undefined) {
      const nextAvatar = userData.avatar ? userData.avatar : null;
      if (existing.avatar && existing.avatar !== nextAvatar) {
        oldAvatarToDelete = existing.avatar;
      }
      updates.avatar = nextAvatar;
    }
    if (userData.location !== undefined) {
      updates.location = userData.location
        ? resolveCountryCode(userData.location) || null
        : null;
    }
    if (userData.isPrivate !== undefined) {
      updates.isPrivate = userData.isPrivate;
    }

    const updatedUser = await db
      .update(users)
      .set(updates)
      .where(eq(users.id, currentUser.id))
      .returning();

    const updatedUserRow = updatedUser[0];
    if (!updatedUserRow) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    if (oldAvatarToDelete) {
      await deleteManagedBlobs([oldAvatarToDelete]);
    }
    invalidateProfileCache(
      currentUser.id,
      currentUser.username,
      updatedUserRow.username,
    );

    return NextResponse.json({
      message: "User updated successfully",
      user: toSelfUser(updatedUserRow),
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
