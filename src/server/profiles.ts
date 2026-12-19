import { and, count, eq, isNull, or, sql } from "drizzle-orm";
import { revalidateTag, unstable_cache } from "next/cache";
import { db } from "~/server/db";
import { follows, users } from "~/server/db/schema";

export type CachedProfile = {
  user: {
    id: string;
    username: string;
    name: string;
    avatar: string | null;
    verified: boolean;
    bio: string | null;
    location: string | null;
    createdAt: string;
    isPrivate: boolean;
  };
  followerCount: number;
  followingCount: number;
};

async function loadProfile(slug: string): Promise<CachedProfile | null> {
  const user = await db.query.users.findFirst({
    where: and(
      isNull(users.deletedAt),
      or(
        eq(users.id, slug),
        sql`lower(${users.username}) = ${slug.toLowerCase()}`,
      ),
    ),
    columns: {
      id: true,
      username: true,
      name: true,
      avatar: true,
      verified: true,
      bio: true,
      location: true,
      createdAt: true,
      isPrivate: true,
    },
  });
  if (!user) return null;

  const [followerRows, followingRows] = await Promise.all([
    db
      .select({ value: count() })
      .from(follows)
      .where(eq(follows.followingId, user.id)),
    db
      .select({ value: count() })
      .from(follows)
      .where(eq(follows.followerId, user.id)),
  ]);

  return {
    user: {
      ...user,
      createdAt: user.createdAt.toISOString(),
    },
    followerCount: Number(followerRows[0]?.value ?? 0),
    followingCount: Number(followingRows[0]?.value ?? 0),
  };
}

export async function getCachedProfile(
  slug: string,
): Promise<CachedProfile | null> {
  const normalized = slug.toLowerCase();
  const cached = unstable_cache(
    loadProfile,
    ["public-profile", normalized],
    {
      revalidate: 60,
      tags: ["profiles", `profile:${normalized}`],
    },
  );
  return cached(slug);
}

/**
 * Invalidate only the cache entries for the supplied user ids/usernames.
 * Falls back to purging all profile entries when no keys are available.
 */
export function invalidateProfileCache(
  ...keys: Array<string | null | undefined>
) {
  const tags =
    keys.length > 0
      ? Array.from(
          new Set(
            keys
              .filter((key): key is string => typeof key === "string")
              .map((key) => key.trim().toLowerCase())
              .filter(Boolean)
              .map((key) => `profile:${key}`),
          ),
        )
      : ["profiles"];
  for (const tag of tags) {
    try {
      revalidateTag(tag);
    } catch {
      // Called outside a request/store context (e.g. unit tests); nothing to purge.
    }
  }
}
