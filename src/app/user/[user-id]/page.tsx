import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import FollowButton from "~/components/FollowButton";
import { ProfileViewTracker } from "~/components/ProfileViewTracker";
import { Post } from "~/components/Post";
import { Textarea } from "~/components/ui/textarea";
import { VerifiedBadge } from "~/components/VerifiedBadge";
import { getCachedProfile } from "~/server/profiles";
import { getCurrentUser } from "~/server/session";

export default async function UserProfile({
  params,
}: {
  params: Promise<{ "user-id": string }>;
}) {
  const { "user-id": userIdSlug } = await params;
  const [profile, currentUser] = await Promise.all([
    getCachedProfile(userIdSlug),
    getCurrentUser(),
  ]);
  if (!profile) notFound();

  const { user, followerIds, followerDetails, followingDetails } = profile;
  const isFollowing = Boolean(
    currentUser && followerIds.includes(currentUser.id),
  );
  const canViewContent =
    !user.isPrivate || currentUser?.id === user.id || isFollowing;
  const visibleFollowers = canViewContent ? followerDetails : [];
  const visibleFollowing = canViewContent ? followingDetails : [];
  const visiblePosts = canViewContent
    ? profile.posts
    : [];

  return (
    <main className="flex min-h-screen min-w-80 flex-col items-center p-4">
      <ProfileViewTracker userId={user.id} />
      <div className="my-6 flex items-center gap-4 md:gap-6">
        <div className="relative h-28 w-28 md:h-48 md:w-48">
          <Image
            src={user.avatar ?? "/default-avatar.png"}
            alt="avatar"
            fill
            sizes="(max-width: 768px) 112px, 192px"
            quality={70}
            className="rounded-full object-cover"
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
                {profile.followerCount}
              </span>
            </h3>
            <h3 className="text-lg font-normal">
              Urmariti{" "}
              <span className="font-semibold text-primary">
                {profile.followingCount}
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
            {visibleFollowers.map((follower) => (
              <Link key={follower.id} href={`/user/${follower.id}`}>
                <div className="flex cursor-pointer items-center gap-2">
                  <Image
                    className="rounded-full"
                    src={follower.avatar ?? "/default-avatar.png"}
                    alt={`${follower.username}'s avatar`}
                    width={40}
                    height={40}
                    sizes="40px"
                    quality={70}
                  />
                  <h2 className="text-xl font-medium">{follower.username}</h2>
                </div>
              </Link>
            ))}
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
            {visibleFollowing.map((following) => (
              <Link key={following.id} href={`/user/${following.id}`}>
                <div className="flex cursor-pointer items-center gap-2">
                  <Image
                    className="rounded-full"
                    src={following.avatar ?? "/default-avatar.png"}
                    alt={`${following.username}'s avatar`}
                    width={40}
                    height={40}
                    sizes="40px"
                    quality={70}
                  />
                  <h2 className="text-xl font-medium">
                    {following.username}
                  </h2>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
      {!canViewContent && (
        <div className="mt-6 rounded-lg border border-primary/30 px-6 py-4 text-center text-text-muted">
          Acest cont este privat. Urmărește-l pentru a-i vedea postările.
        </div>
      )}
      <div className="mt-9 flex min-h-screen w-full flex-col items-center justify-center gap-4 bg-background px-2 py-6 text-text">
        {visiblePosts.map((post) => (
          <Post
            key={post.id}
            post={{
              id: post.id,
              content: post.content,
              imageUrl: post.imageUrl,
              mediaUrls: post.mediaUrls,
              pinned: post.pinned,
              createdAt: new Date(post.createdAt),
              commentsCount: post.commentsCount,
              comments: [],
              likes: post.likes,
              author: {
                id: user.id,
                username: user.username,
                email: "",
                bio: user.bio,
                location: user.location,
                avatar: user.avatar,
                verified: user.verified,
                createdAt: user.createdAt,
              },
            }}
          />
        ))}
      </div>
    </main>
  );
}
