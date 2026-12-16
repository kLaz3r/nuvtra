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

export const getCachedProfile = unstable_cache(loadProfile, ["public-profile"], {
  revalidate: 60,
  tags: ["profiles"],
});

export function invalidateProfileCache() {
  try {
    revalidateTag("profiles");
  } catch {
    // Called outside a request/store context (e.g. unit tests); nothing to purge.
  }
}
