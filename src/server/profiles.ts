import { and, eq, inArray, isNull, or, sql } from "drizzle-orm";
import { unstable_cache } from "next/cache";
import { db } from "~/server/db";
import { follows, users } from "~/server/db/schema";
import { getVisibleCommentCounts } from "~/server/post-stats";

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
  followerIds: string[];
  followerDetails: {
    id: string;
    name: string;
    username: string;
    avatar: string | null;
    location: string | null;
  }[];
  followingDetails: {
    id: string;
    name: string;
    username: string;
    avatar: string | null;
    location: string | null;
  }[];
  posts: {
    id: string;
    content: string;
    imageUrl: string | null;
    mediaUrls: string[];
    pinned: boolean;
    createdAt: string;
    commentsCount: number;
    likes: { id: string; userId: string; postId: string }[];
  }[];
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
      .select({ followerId: follows.followerId })
      .from(follows)
      .where(eq(follows.followingId, user.id)),
    db
      .select({ followingId: follows.followingId })
      .from(follows)
      .where(eq(follows.followerId, user.id)),
  ]);

  const followerIds = followerRows.map((row) => row.followerId);
  const followingIds = followingRows.map((row) => row.followingId);

  const [followerDetails, followingDetails] = await Promise.all([
    followerIds.length > 0
      ? db
          .select({
            id: users.id,
            name: users.name,
            username: users.username,
            avatar: users.avatar,
            location: users.location,
          })
          .from(users)
          .where(
            and(inArray(users.id, followerIds), isNull(users.deletedAt)),
          )
      : Promise.resolve([]),
    followingIds.length > 0
      ? db
          .select({
            id: users.id,
            name: users.name,
            username: users.username,
            avatar: users.avatar,
            location: users.location,
          })
          .from(users)
          .where(
            and(inArray(users.id, followingIds), isNull(users.deletedAt)),
          )
      : Promise.resolve([]),
  ]);

  const postRows = await db.query.posts.findMany({
    where: (posts, { and, eq, isNull }) =>
      and(
        eq(posts.authorId, user.id),
        eq(posts.status, "published"),
        eq(posts.moderationStatus, "visible"),
        isNull(posts.deletedAt),
      ),
    columns: {
      id: true,
      content: true,
      imageUrl: true,
      mediaUrls: true,
      pinned: true,
      timestamp: true,
    },
    with: { likes: true },
    orderBy: (posts, { desc }) => [
      desc(posts.pinned),
      desc(posts.timestamp),
    ],
    limit: 30,
  });

  const postIds = postRows.map((post) => post.id);
  const commentCounts = await getVisibleCommentCounts(postIds);

  return {
    user: {
      ...user,
      createdAt: user.createdAt.toISOString(),
    },
    followerCount: followerIds.length,
    followingCount: followingIds.length,
    followerIds,
    followerDetails,
    followingDetails,
    posts: postRows.map((post) => ({
      id: post.id,
      content: post.content,
      imageUrl: post.imageUrl,
      mediaUrls: post.mediaUrls,
      pinned: post.pinned,
      createdAt: post.timestamp.toISOString(),
      commentsCount: commentCounts.get(post.id) ?? 0,
      likes: post.likes,
    })),
  };
}

export const getCachedProfile = unstable_cache(loadProfile, ["public-profile"], {
  revalidate: 60,
  tags: ["profiles"],
});
