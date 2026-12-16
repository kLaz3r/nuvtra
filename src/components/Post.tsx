import Image from "next/image";
import { PostViewTracker } from "~/components/PostViewTracker";
import InteractionButtons from "~/components/InteractionButtons.client";
import { PostActions } from "~/components/PostActions";
import { PostUtilityActions } from "~/components/PostUtilityActions";
import { RichText } from "~/components/RichText";
import { VerifiedBadge } from "~/components/VerifiedBadge";
import { Avatar, AvatarFallback, AvatarImage } from "~/components/ui/avatar";

export type User = {
  id: string;
  username: string;
  email: string;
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
  comments: {
    id: string;
    content: string;
    timestamp: Date;
    authorId: string | Date;
    postId: string;
    author: {
      location: string | null;
      id: string;
      username: string;
      avatar: string | null;
      verified?: boolean;
    };
  }[];
  likes: {
    id: string;
    userId: string;
    postId: string;
  }[];
};

export const Post = ({ post }: { post: Post }) => {
  if (!post) {
    return null;
  }
  const media =
    post.mediaUrls && post.mediaUrls.length > 0
      ? post.mediaUrls
      : post.imageUrl
        ? [post.imageUrl]
        : [];

  return (
    <div className="flex min-h-32 w-full max-w-[500px] flex-col items-start justify-start gap-4 rounded-lg bg-background p-6 shadow-post md:max-w-[650px]">
      <PostViewTracker postId={post.id} />
      <div className="flex w-full items-center justify-between">
        <a href={`/user/${post.author.id}`} className="flex items-center gap-4">
          <Avatar>
            <AvatarImage src={post.author.avatar ?? "/default-avatar.png"} />
            <AvatarFallback>{post.author.username[0]}</AvatarFallback>
          </Avatar>
          <div className="flex items-center gap-1.5">
            <h2 className="text-lg font-semibold">{post.author.username}</h2>
            {post.author.verified && <VerifiedBadge />}
          </div>
        </a>
        <div className="flex items-center gap-3">
          <PostActions
            postId={post.id}
            content={post.content}
            authorId={post.author.id}
            pinned={post.pinned ?? false}
          />
          <InteractionButtons
            likes={post.likes}
            postId={post.id}
            commentsNum={post.comments.length}
            mediaQuery="hidden md:flex"
          />
        </div>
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
              className="relative h-64 w-full overflow-hidden rounded-md"
            >
              <Image
                src={url}
                alt={`post media ${index + 1}`}
                fill
                sizes="(max-width: 768px) 300px, 600px"
                style={{ objectFit: "cover" }}
              />
            </div>
          ))}
        </div>
      )}
      <div className="flex w-full items-center justify-between gap-2">
        <PostUtilityActions
          postId={post.id}
          initialSaved={post.saved ?? false}
        />
      </div>
      <InteractionButtons
        likes={post.likes}
        postId={post.id}
        commentsNum={post.comments.length}
        mediaQuery="md:hidden"
      />
    </div>
  );
};
