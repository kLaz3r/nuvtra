/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { and, eq, isNull, or, sql } from "drizzle-orm";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import FollowButton from "~/components/FollowButton";
import { ProfileViewTracker } from "~/components/ProfileViewTracker";
import { VerifiedBadge } from "~/components/VerifiedBadge";
import { Post } from "~/components/Post";
import { Textarea } from "~/components/ui/textarea";
import { db } from "~/server/db";
import { getCurrentUser } from "~/server/session";
import { posts, users } from "~/server/db/schema";

export default async function UserProfile({
  params,
}: {
  params: Promise<string>;
}) {
  const slug = await params;
  const userIdSlug = (slug as unknown as { "user-id": string })["user-id"];
  const currentUser = await getCurrentUser();

  const user = await db.query.users.findFirst({
    where: and(
      isNull(users.deletedAt),
      or(
        eq(users.id, userIdSlug),
        sql`lower(${users.username}) = ${userIdSlug.toLowerCase()}`,
      ),
    ),
    with: {
      posts: {
        where: (posts, { and, eq, isNull }) =>
          and(
            eq(posts.status, "published"),
            eq(posts.moderationStatus, "visible"),
            isNull(posts.deletedAt),
          ),
      },
      comments: true,
      likes: true,
      receivedNotifications: true,
      createdNotifications: true,
      followedBy: true,
      following: true,
    },
  });
  if (!user) {
    notFound();
  }

  const isFollowing = Boolean(
    currentUser &&
      user.followedBy.some((follow) => follow.followerId === currentUser.id),
  );
  const canViewContent =
    !user.isPrivate || currentUser?.id === user.id || isFollowing;

  // Fetch follower details limited to 5 iterations
  const limitedFollowedBy = canViewContent ? user.followedBy.slice(0, 5) : [];
  const followerDetails = await Promise.all(
    limitedFollowedBy.map(async (follow) => {
      return await db.query.users.findFirst({
        where: and(
          eq(users.id, follow.followerId),
          isNull(users.deletedAt),
        ),
      });
    }),
  );

  // Fetch following details limited to 5 iterations
  const limitedFollowing = canViewContent ? user.following.slice(0, 5) : [];
  const followingDetails = await Promise.all(
    limitedFollowing.map(async (follow) => {
      return await db.query.users.findFirst({
        where: and(
          eq(users.id, follow.followingId),
          isNull(users.deletedAt),
        ),
      });
    }),
  );

  // For each post (from user.posts array), re-fetch the full post info from the database
  const orderedPosts = canViewContent
    ? [...user.posts].sort((a, b) => Number(b.pinned) - Number(a.pinned))
    : [];
  const postsWithFullInfo = await Promise.all(
    orderedPosts.map(async (postSummary) => {
      const fullPost = await db.query.posts.findFirst({
        where: and(
          eq(posts.id, postSummary.id),
          eq(posts.status, "published"),
          eq(posts.moderationStatus, "visible"),
          isNull(posts.deletedAt),
        ),
        with: {
          // Fetch complete author details
          author: {
            columns: {
              id: true,
              username: true,
              avatar: true,
              email: true,
              bio: true,
              location: true,
              createdAt: true,
            },
          },
          // Also fetch comments with their authors
          comments: {
            where: (comments, { eq }) =>
              eq(comments.moderationStatus, "visible"),
            with: {
              author: {
                columns: {
                  id: true,
                  username: true,
                  avatar: true,
                  location: true,
                },
              },
            },
          },
          likes: true,
        },
      });

      // Check if fullPost is defined
      if (!fullPost) return null; // Return null if fullPost is undefined

      // Map the properties to match the Post type
      return {
        id: fullPost.id,
        content: fullPost.content,
        imageUrl: fullPost.imageUrl,
        mediaUrls: fullPost.mediaUrls,
        pinned: fullPost.pinned,
        status: fullPost.status,
        createdAt: new Date(fullPost.timestamp),
        authorId: fullPost.authorId,
        comments: fullPost.comments.map((comment) => ({
          id: comment.id,
          content: comment.content,
          timestamp: comment.timestamp,
          authorId: comment.authorId,
          postId: comment.postId,
          author: {
            id: comment.author.id,
            username: comment.author.username,
            avatar: comment.author.avatar,
            location: comment.author.location ?? null,
          },
        })),
        likes: fullPost.likes, // Extract user IDs from likes
        author: fullPost.author,
      };
    }),
  );

  const validPosts = postsWithFullInfo.filter(Boolean);

  return (
    <main className="flex min-h-screen min-w-80 flex-col items-center p-4">
      <ProfileViewTracker userId={user.id} />
      <div className="my-6 flex items-center gap-4 md:gap-6">
        <div className="relative h-28 w-28 md:h-48 md:w-48">
          <Image
            src={user.avatar ?? "/default-avatar.png"}
            alt="avatar"
            fill
            className="rounded-full"
          />
        </div>
        <div className="flex flex-col items-start justify-start gap-2">
          <div className="flex items-center gap-2">
            <h1 className="text-4xl font-semibold md:text-6xl">
              {user.username}
            </h1>
            {user.verified && <VerifiedBadge className="h-6 w-6" />}
            {user.isPrivate && (
              <span className="rounded-full border border-primary/40 px-2 py-0.5 text-xs text-text-muted">
                Cont privat
              </span>
            )}
          </div>
          <h3 className="text-lg font-normal md:text-2xl">{user.location}</h3>
          <div className="flex w-full flex-wrap items-center justify-between gap-4">
            <h3 className="text-lg font-normal">
              Urmaritori{" "}
              <span className="font-semibold text-primary">
                {user.followedBy.length}
              </span>
            </h3>
            <h3 className="text-lg font-normal">
              Urmariti{" "}
              <span className="font-semibold text-primary">
                {user.following.length}
              </span>
            </h3>
          </div>
          <p className="text-sm text-text-muted">
            Membru din{" "}
            {new Date(user.createdAt).toLocaleDateString("ro-RO", {
              year: "numeric",
              month: "long",
            })}
          </p>
          {currentUser?.id === user.id ? (
            <Link
              href="/settings"
              className="mt-2 rounded-md border border-primary px-6 py-2 text-lg font-semibold text-primary hover:bg-primary/10"
            >
              Editează profilul
            </Link>
          ) : (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <FollowButton
                followingId={user.id}
                className="rounded-md bg-gradient-to-r from-primary to-secondary px-6 py-2 text-lg font-semibold text-white transition-transform hover:scale-105"
              ></FollowButton>
              <Link
                href={`/messages?userId=${user.id}`}
                className="rounded-md border border-primary px-6 py-2 text-lg font-semibold text-primary hover:bg-primary/10"
              >
                Trimite mesaj
              </Link>
            </div>
          )}
        </div>
      </div>
      <div className="flex w-full max-w-96 flex-col items-start justify-start gap-2">
        <h1 className="text-2xl font-semibold">Bio</h1>
        <div className="relative w-full">
          <div className="absolute inset-0 rounded-md bg-gradient-to-r from-primary to-secondary"></div>
          <Textarea
            className="relative m-[1px] min-h-32 w-[calc(100%-2px)] bg-background"
            value={user.bio ?? "Utilizatorul nu are biografie"}
            readOnly
          />
        </div>
      </div>
      <div className="mt-9 flex w-full max-w-96 flex-row items-start justify-between gap-4">
        <div className="flex flex-col items-start justify-start gap-2">
          <Link
            href={`/user/${user.id}/followers`}
            className="text-2xl font-semibold hover:underline"
          >
            Urmaritori
          </Link>
          <div className="flex w-full flex-wrap items-center justify-between gap-4">
            {followerDetails.map(
              (follower) =>
                follower && (
                  <Link key={follower.id} href={`/user/${follower.id}`}>
                    <div className="flex cursor-pointer items-center gap-2">
                      <Image
                        className="rounded-full"
                        src={follower.avatar ?? "/default-avatar.png"}
                        alt={`${follower.username}'s avatar`}
                        width={40}
                        height={40}
                      />
                      <h2 className="text-xl font-medium">
                        {follower.username}
                      </h2>
                    </div>
                  </Link>
                ),
            )}
          </div>
        </div>
        <div className="flex flex-col items-start justify-start gap-2">
          <Link
            href={`/user/${user.id}/following`}
            className="text-2xl font-semibold hover:underline"
          >
            Urmariti
          </Link>
          <div className="flex w-full flex-wrap items-center justify-between gap-4">
            {followingDetails.map(
              (following) =>
                following && (
                  <Link key={following.id} href={`/user/${following.id}`}>
                    <div className="flex cursor-pointer items-center gap-2">
                      <Image
                        className="rounded-full"
                        src={following.avatar ?? "/default-avatar.png"}
                        alt={`${following.username}'s avatar`}
                        width={40}
                        height={40}
                      />
                      <h2 className="text-xl font-medium">
                        {following.username}
                      </h2>
                    </div>
                  </Link>
                ),
            )}
          </div>
        </div>
      </div>
      {!canViewContent && (
        <div className="mt-6 rounded-lg border border-primary/30 px-6 py-4 text-center text-text-muted">
          Acest cont este privat. Urmărește-l pentru a-i vedea postările.
        </div>
      )}
      <div className="mt-9 flex min-h-screen w-full flex-col items-center justify-center gap-4 bg-background px-2 py-6 text-text">
        {validPosts.map((post) =>
          post ? <Post key={post.id} post={post} /> : null,
        )}
      </div>
    </main>
  );
}
