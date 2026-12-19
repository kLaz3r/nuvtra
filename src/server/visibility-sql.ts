import { sql, type SQL, type SQLWrapper } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { blocks, follows, users } from "~/server/db/schema";

/**
 * Builds a SQL predicate that is true when `viewerId` may see content authored
 * by the user in `authorIdColumn`. Enforces soft-deletion, private-account
 * follow gating, and two-way blocks inside Postgres instead of loading every
 * hidden account id into application memory.
 */
export function getAuthorVisibilityFilter(
  viewerId: string | null,
  authorIdColumn: SQLWrapper,
): SQL {
  const author = alias(users, "visibility_author");

  const authorState = viewerId
    ? sql`(
        ${author.isPrivate} = false
        OR ${author.id} = ${viewerId}
        OR EXISTS (
          SELECT 1 FROM ${follows}
          WHERE ${follows.followerId} = ${viewerId}
            AND ${follows.followingId} = ${author.id}
        )
      )`
    : sql`${author.isPrivate} = false`;

  const blockState = viewerId
    ? sql`NOT EXISTS (
        SELECT 1 FROM ${blocks}
        WHERE (${blocks.blockerId} = ${viewerId} AND ${blocks.blockedId} = ${author.id})
           OR (${blocks.blockerId} = ${author.id} AND ${blocks.blockedId} = ${viewerId})
      )`
    : sql`true`;

  return sql`EXISTS (
    SELECT 1 FROM ${author}
    WHERE ${author.id} = ${authorIdColumn}
      AND ${author.deletedAt} IS NULL
      AND ${authorState}
      AND ${blockState}
  )`;
}

/** SQL predicate excluding accounts that block or are blocked by the viewer. */
export function getNotBlockedFilter(
  viewerId: string | null,
  userIdColumn: SQLWrapper,
): SQL {
  if (!viewerId) return sql`true`;
  return sql`NOT EXISTS (
    SELECT 1 FROM ${blocks}
    WHERE (${blocks.blockerId} = ${viewerId} AND ${blocks.blockedId} = ${userIdColumn})
       OR (${blocks.blockerId} = ${userIdColumn} AND ${blocks.blockedId} = ${viewerId})
  )`;
}
