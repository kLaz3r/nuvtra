export type ApiPost = {
  id: string;
  content: string;
  imageUrl: string | null;
  mediaUrls?: string[];
  pinned?: boolean;
  status?: string;
  timestamp?: string | Date;
  createdAt?: string | Date;
  saved?: boolean;
  suggested?: boolean;
  hashtags?: string[];
  author?: {
    id: string;
    name?: string | null;
    username: string;
    avatar: string | null;
    email?: string;
    bio: string | null;
    location: string | null;
    verified?: boolean;
    createdAt: string | Date;
  };
  comments?: {
    id: string;
    content: string;
    timestamp: string | Date;
    authorId: string;
    author?: {
      id: string;
      name?: string | null;
      username: string;
      avatar: string | null;
      location: string | null;
      verified?: boolean;
    };
  }[];
  commentsCount?: number;
  likes?: {
    id: string;
    userId: string;
    postId: string;
  }[];
  likesCount?: number;
  likedByMe?: boolean;
};

export function mapApiPostToPost(post: ApiPost) {
  const createdAt = post.createdAt ?? post.timestamp ?? "";
  const author = post.author;
  return {
    id: post.id,
    content: post.content,
    imageUrl: post.imageUrl,
    mediaUrls: post.mediaUrls ?? (post.imageUrl ? [post.imageUrl] : []),
    pinned: post.pinned ?? false,
    status: post.status,
    createdAt: new Date(createdAt),
    saved: post.saved ?? false,
    suggested: post.suggested ?? false,
    hashtags: post.hashtags ?? [],
    author: author
      ? {
          id: author.id,
          name: author.name,
          username: author.username,
          email: author.email ?? "",
          bio: author.bio,
          location: author.location,
          avatar: author.avatar,
          verified: author.verified,
          createdAt:
            author.createdAt instanceof Date
              ? author.createdAt.toISOString()
              : author.createdAt,
        }
      : {
          id: "",
          name: "",
          username: "",
          email: "",
          bio: "",
          location: "",
          avatar: null,
          createdAt: "",
        },
    commentsCount: post.commentsCount ?? (post.comments ?? []).length,
    comments: (post.comments ?? []).map((comment) => ({
      id: comment.id,
      content: comment.content,
      timestamp: new Date(comment.timestamp),
      authorId: comment.authorId,
      postId: post.id,
      author: {
        id: comment.author?.id ?? "",
        name: comment.author?.name ?? "",
        username: comment.author?.username ?? "",
        avatar: comment.author?.avatar ?? null,
        location: comment.author?.location ?? null,
      },
    })),
    likes: post.likes ?? [],
    likesCount: post.likesCount ?? post.likes?.length ?? 0,
    likedByMe: post.likedByMe ?? false,
  };
}

export type OwnPostRow = {
  id: string;
  content: string;
  imageUrl: string | null;
  mediaUrls: string[];
  pinned: boolean;
  status: string;
  scheduledAt: Date | string | null;
  timestamp: Date | string;
  hashtags: string[];
};

/**
 * Safe DTO for endpoints that return a post to its author. Strips internal
 * moderation/deletion fields and never exposes another user's data.
 */
export function toOwnPostDto(post: OwnPostRow) {
  return {
    id: post.id,
    content: post.content,
    imageUrl: post.imageUrl,
    mediaUrls: post.mediaUrls,
    pinned: post.pinned,
    status: post.status,
    scheduledAt:
      post.scheduledAt instanceof Date
        ? post.scheduledAt.toISOString()
        : post.scheduledAt,
    timestamp:
      post.timestamp instanceof Date
        ? post.timestamp.toISOString()
        : post.timestamp,
    hashtags: post.hashtags,
  };
}
