import Image from "next/image";
import Link from "next/link";
import { CountryLabel } from "~/components/CountryLabel";
import { PostViewTracker } from "~/components/PostViewTracker";
import { PostTimestamp } from "~/components/PostTimestamp";
import InteractionButtons from "~/components/InteractionButtons.client";
import { PostActions } from "~/components/PostActions";
import { PostUtilityActions } from "~/components/PostUtilityActions";
import { RichText } from "~/components/RichText";
import { VerifiedBadge } from "~/components/VerifiedBadge";
import { Avatar, AvatarFallback, AvatarImage } from "~/components/ui/avatar";
import { getDisplayName } from "~/lib/user";

export type User = {
  id: string;
  name?: string | null;
  username: string;
  email?: string;
  bio: string | null;
  createdAt: string | Date;
  location: string | null;
  avatar: string | null;
  verified?: boolean;
};

export type Post = {
  id: string;
  content: string;
  imageUrl: string | null;
  mediaUrls?: string[];
  pinned?: boolean;
  status?: string;
  createdAt: Date;
  saved?: boolean;
  suggested?: boolean;
  hashtags?: string[];
  author: User;
  commentsCount?: number;
  comments: {
    id: string;
    content: string;
    timestamp: Date;
    authorId: string | Date;
    postId: string;
    author: {
      location: string | null;
      id: string;
      name?: string | null;
      username: string;
      avatar: string | null;
      verified?: boolean;
    };
  }[];
  likes?: {
    id: string;
    userId: string;
    postId: string;
  }[];
  likesCount?: number;
  likedByMe?: boolean;
};

export const Post = ({
  post,
  trackView = false,
}: {
  post: Post;
  trackView?: boolean;
}) => {
  if (!post) {
    return null;
  }
  const commentsCount = post.commentsCount ?? post.comments.length;
  const media =
    post.mediaUrls && post.mediaUrls.length > 0
      ? post.mediaUrls
      : post.imageUrl
        ? [post.imageUrl]
        : [];

  return (
    <div className="flex min-h-32 w-full max-w-[500px] animate-fade-up flex-col items-start justify-start gap-4 rounded-lg border border-transparent bg-background p-4 shadow-post transition-all duration-300 hover:border-primary/25 hover:shadow-[0_10px_45px_-14px_rgba(29,183,237,0.45)] sm:p-6 md:max-w-[650px]">
      {trackView && <PostViewTracker postId={post.id} />}
      <div className="flex w-full items-center gap-3">
        <Link href={`/user/${post.author.id}`} className="flex min-w-0 items-center gap-3">
          <Avatar>
            <AvatarImage src={post.author.avatar ?? "/default-avatar.png"} />
            <AvatarFallback>
              {getDisplayName(post.author.name, post.author.username)[0]}
            </AvatarFallback>
          </Avatar>
          <div className="flex min-w-0 flex-col">
            <div className="flex items-center gap-1.5">
              <h2 className="truncate text-base font-semibold sm:text-lg">
                {getDisplayName(post.author.name, post.author.username)}
              </h2>
              {post.author.verified && <VerifiedBadge />}
            </div>
            <div className="flex items-center gap-1.5 text-xs text-text-muted">
              <span className="truncate">@{post.author.username}</span>
              {post.author.location && (
                <CountryLabel
                  location={post.author.location}
                  showName={false}
                />
              )}
            </div>
          </div>
        </Link>
        <PostTimestamp
          createdAt={post.createdAt}
          className="ml-auto shrink-0"
        />
      </div>
      {[post.suggested, post.pinned].some(Boolean) && (
        <div className="flex flex-wrap gap-2">
          {post.pinned && (
            <span className="rounded-full bg-primary/15 px-2 py-1 text-xs font-semibold text-primary">
              📌 Fixat
            </span>
          )}
          {post.suggested && (
            <span className="rounded-full bg-primary/15 px-2 py-1 text-xs font-semibold text-primary">
              Sugerat pentru tine
            </span>
          )}
        </div>
      )}
      <RichText content={post.content} />
      {media.length > 0 && (
        <div
          className={`grid w-full gap-2 ${
            media.length === 1
              ? "grid-cols-1"
              : media.length === 2
                ? "grid-cols-2"
                : media.length === 3
                  ? "grid-cols-2"
                  : "grid-cols-2"
          }`}
        >
          {media.map((url, index) => (
            <div
              key={`${url}-${index}`}
              className="w-full overflow-hidden rounded-md bg-black"
            >
              <Image
                src={url}
                alt={`post media ${index + 1}`}
                width={1200}
                height={900}
                sizes={
                  media.length === 1
                    ? "(max-width: 768px) 100vw, 650px"
                    : "(max-width: 768px) 50vw, 325px"
                }
                quality={75}
                style={{
                  width: "100%",
                  height: "auto",
                  objectFit: "contain",
                }}
              />
            </div>
          ))}
        </div>
      )}
      <div className="flex w-full flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <InteractionButtons
            likes={post.likes ?? []}
            likesCount={post.likesCount}
            likedByMe={post.likedByMe}
            postId={post.id}
            commentsNum={commentsCount}
            mediaQuery=""
          />
          <PostUtilityActions
            postId={post.id}
            initialSaved={post.saved ?? false}
          />
        </div>
        <PostActions
          postId={post.id}
          content={post.content}
          authorId={post.author.id}
          pinned={post.pinned ?? false}
        />
      </div>
    </div>
  );
};
