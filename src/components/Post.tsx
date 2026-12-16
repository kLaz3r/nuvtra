import Image from "next/image";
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

  return (
    <div className="flex min-h-32 w-full max-w-[500px] flex-col items-start justify-start gap-4 rounded-lg bg-background p-6 shadow-post md:max-w-[650px]">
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
          />
          <InteractionButtons
            likes={post.likes}
            postId={post.id}
            commentsNum={post.comments.length}
            mediaQuery="hidden md:flex"
          />
        </div>
      </div>
      {post.suggested && (
        <span className="rounded-full bg-primary/15 px-2 py-1 text-xs font-semibold text-primary">
          Sugerat pentru tine
        </span>
      )}
      <RichText content={post.content} />
      {post.imageUrl && (
        <div className="relative h-96 w-full">
          <Image
            src={post.imageUrl}
            alt="post image"
            fill
            sizes="(max-width: 768px) 300px, 600px"
            style={{ objectFit: "contain" }}
            placeholder="blur"
            blurDataURL="placeholder.jpg"
          />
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
