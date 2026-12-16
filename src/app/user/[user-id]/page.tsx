import { MessageSquare, Pencil } from "lucide-react";
import Image from "next/image";
import { notFound } from "next/navigation";
import { CountryLabel } from "~/components/CountryLabel";
import FollowButton from "~/components/FollowButton";
import { ProfileViewTracker } from "~/components/ProfileViewTracker";
import { Post } from "~/components/Post";
import { ProfileFollowLists } from "~/components/ProfileFollowLists";
import { IconLink } from "~/components/ui/icon-button";
import { VerifiedBadge } from "~/components/VerifiedBadge";
import { getDisplayName } from "~/lib/user";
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
  const visiblePosts = canViewContent ? profile.posts : [];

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
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-4xl font-semibold md:text-6xl">
              {getDisplayName(user.name, user.username)}
            </h1>
            {user.verified && <VerifiedBadge className="h-6 w-6" />}
            {user.isPrivate && (
              <span className="rounded-full border border-primary/40 px-2 py-0.5 text-xs text-text-muted">
                Cont privat
              </span>
            )}
          </div>
          <p className="text-base text-text-muted">@{user.username}</p>
          <h3 className="flex items-center gap-2 text-lg font-normal md:text-2xl">
            <CountryLabel location={user.location} />
          </h3>
          <ProfileFollowLists
            followerCount={profile.followerCount}
            followingCount={profile.followingCount}
            followers={followerDetails}
            following={followingDetails}
            canViewContent={canViewContent}
          />
          <p className="text-sm text-text-muted">
            Membru din{" "}
            {new Date(user.createdAt).toLocaleDateString("ro-RO", {
              year: "numeric",
              month: "long",
            })}
          </p>
          {currentUser?.id === user.id ? (
            <IconLink
              href="/settings"
              label="Editează profilul"
              variant="outline"
              size="md"
              wrapperClassName="mt-2"
              tooltipSide="left"
            >
              <Pencil />
            </IconLink>
          ) : (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <FollowButton followingId={user.id} />
              <IconLink
                href={`/messages?userId=${user.id}`}
                label="Trimite mesaj"
                variant="outline"
                size="md"
                tooltipSide="left"
              >
                <MessageSquare />
              </IconLink>
            </div>
          )}
        </div>
      </div>
      <section className="w-full max-w-2xl rounded-lg border border-primary/20 bg-background p-5 text-left shadow-post">
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-text-muted">
          Bio
        </h2>
        {user.bio?.trim() ? (
          <p className="whitespace-pre-wrap text-base leading-relaxed text-text">
            {user.bio}
          </p>
        ) : (
          <p className="text-sm italic text-text-muted">
            Utilizatorul nu are biografie.
          </p>
        )}
      </section>
      {!canViewContent && (
        <div className="mt-4 rounded-lg border border-primary/30 px-6 py-4 text-center text-text-muted">
          Acest cont este privat. Urmărește-l pentru a-i vedea postările.
        </div>
      )}
      <section className="mt-6 flex w-full max-w-[650px] flex-col items-start gap-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-text-muted">
          Postări
        </h2>
        {visiblePosts.length === 0 ? (
          <p className="w-full text-center text-sm text-text-muted">
            Nu există postări.
          </p>
        ) : (
          <div className="flex w-full flex-col items-center gap-4">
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
                    name: user.name,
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
        )}
      </section>
    </main>
  );
}
