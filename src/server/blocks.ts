import { and, eq, or } from "drizzle-orm";
import { db } from "~/server/db";
import { blocks } from "~/server/db/schema";

export async function getBlockedUserIds(userId: string): Promise<string[]> {
  const rows = await db
    .select({ blockerId: blocks.blockerId, blockedId: blocks.blockedId })
    .from(blocks)
    .where(or(eq(blocks.blockerId, userId), eq(blocks.blockedId, userId)));
  const ids = new Set<string>();
  for (const row of rows) {
    ids.add(row.blockerId === userId ? row.blockedId : row.blockerId);
  }
  return [...ids];
}

export async function isBlockedBetween(
  userA: string,
  userB: string,
): Promise<boolean> {
  const row = await db.query.blocks.findFirst({
    where: or(
      and(eq(blocks.blockerId, userA), eq(blocks.blockedId, userB)),
      and(eq(blocks.blockerId, userB), eq(blocks.blockedId, userA)),
    ),
  });
  return Boolean(row);
}
