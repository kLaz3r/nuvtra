import { and, eq, isNotNull, isNull, ne, or, sql } from "drizzle-orm";
import { db } from "~/server/db";
import { blocks, follows, users } from "~/server/db/schema";
import { getBlockedUserIds } from "~/server/blocks";

/**
 * Returns author IDs whose content must never be shown to the given viewer:
 * blocked in either direction, soft-deleted accounts, and private accounts
 * the viewer does not follow.
 */
export async function getHiddenAuthorIds(viewerId: string): Promise<string[]> {
  const [blockedIds, hiddenRows] = await Promise.all([
    getBlockedUserIds(viewerId),
    db
      .select({ id: users.id })
      .from(users)
      .where(
        and(
          ne(users.id, viewerId),
          or(
            isNotNull(users.deletedAt),
            and(
              eq(users.isPrivate, true),
              sql`NOT EXISTS (
                SELECT 1 FROM ${follows}
                WHERE ${follows.followerId} = ${viewerId}
                  AND ${follows.followingId} = ${users.id}
              )`,
            ),
          ),
        ),
      ),
  ]);

  const hidden = new Set<string>(blockedIds);
  for (const row of hiddenRows) hidden.add(row.id);
  hidden.delete(viewerId);
  return [...hidden];
}

/**
 * Central authorization check for reading an author's content.
 * Enforces deletion, private-account follow gating and two-way blocks.
 */
export async function canViewAuthorContent(
  viewerId: string | null,
  authorId: string,
): Promise<boolean> {
  if (viewerId === authorId) return true;

  const author = await db.query.users.findFirst({
    where: and(eq(users.id, authorId), isNull(users.deletedAt)),
    columns: { id: true, isPrivate: true },
  });
  if (!author) return false;

  if (!viewerId) return !author.isPrivate;

  const [blocked, follow] = await Promise.all([
    db.query.blocks.findFirst({
      where: or(
        and(eq(blocks.blockerId, viewerId), eq(blocks.blockedId, authorId)),
        and(eq(blocks.blockerId, authorId), eq(blocks.blockedId, viewerId)),
      ),
      columns: { id: true },
    }),
    author.isPrivate
      ? db.query.follows.findFirst({
          where: and(
            eq(follows.followerId, viewerId),
            eq(follows.followingId, authorId),
          ),
          columns: { id: true },
        })
      : Promise.resolve({ id: "public" }),
  ]);

  if (blocked) return false;
  if (author.isPrivate && !follow) return false;
  return true;
}
