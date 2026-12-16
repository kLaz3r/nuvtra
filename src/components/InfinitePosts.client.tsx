"use client";

import dynamic from "next/dynamic";
import React, { useCallback, useEffect, useRef, useState } from "react";

const Post = dynamic(
  () => import("~/components/Post").then((mod) => mod.Post),
  { ssr: true },
);

export type PostType = {
  id: string;
  content: string;
  imageUrl: string | null;
  mediaUrls?: string[];
  pinned?: boolean;
  status?: string;
  timestamp?: string;
  createdAt?: string;
  saved?: boolean;
  suggested?: boolean;
  hashtags?: string[];
  author?: {
    id: string;
    name?: string | null;
    username: string;
    avatar: string | null;
    email: string;
    bio: string | null;
    location: string | null;
    verified?: boolean;
    createdAt: string;
  };
  comments?: {
    id: string;
    content: string;
    timestamp: string;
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
  likes: {
    id: string;
    userId: string;
    postId: string;
  }[];
};

type PostsResponse = {
  posts: PostType[];
  nextCursor: string | null;
};

export default function InfinitePosts({
  tab,
  saved = false,
  collectionId,
}: {
  tab?: "for-you" | "following";
  saved?: boolean;
  collectionId?: string;
} = {}) {
  const [posts, setPosts] = useState<PostType[]>([]);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(false);
  const observer = useRef<IntersectionObserver | null>(null);
  const loadMoreRef = useRef<HTMLDivElement>(null);
  const cursorRef = useRef<string | null>(null);
  const loadingRef = useRef(false);

  const loadPosts = useCallback(async () => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    setLoading(true);
    const limit = 10;
    const cursor = cursorRef.current;
    try {
      const params = new URLSearchParams({ limit: String(limit) });
      if (cursor) params.set("cursor", cursor);
      if (tab && !saved && !collectionId) params.set("tab", tab);
      if (collectionId) params.set("collectionId", collectionId);
      const endpoint = collectionId
        ? "/api/collections/posts"
        : saved
          ? "/api/posts/saved"
          : "/api/posts/get";
      const res = await fetch(`${endpoint}?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to fetch posts");
      const data = (await res.json()) as PostsResponse;

      setPosts((prevPosts) => {
        const newPosts = data.posts.filter(
          (post) => !prevPosts.some((p) => p.id === post.id),
        );
        return [...prevPosts, ...newPosts];
      });
      cursorRef.current = data.nextCursor;
      setHasMore(Boolean(data.nextCursor));
    } catch (error) {
      console.error(error);
      setHasMore(false);
    } finally {
      loadingRef.current = false;
      setLoading(false);
    }
  }, [collectionId, saved, tab]);

  useEffect(() => {
    void loadPosts();
  }, [loadPosts]);

  useEffect(() => {
    if (loading || !hasMore) return;
    if (observer.current) observer.current.disconnect();
    observer.current = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting) {
        void loadPosts();
      }
    });
    if (loadMoreRef.current) {
      observer.current.observe(loadMoreRef.current);
    }
    return () => observer.current?.disconnect();
  }, [loading, hasMore, loadPosts]);

  return (
    <div className="flex w-full max-w-[650px] flex-col items-center gap-4">
      {posts.map((post) => {
        const createdAt = post.createdAt ?? post.timestamp ?? "";
        const author = post.author;
        return (
          <Post
            key={post.id}
            post={{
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
                    email: author.email,
                    bio: author.bio,
                    location: author.location,
                    avatar: author.avatar,
                    verified: author.verified,
                    createdAt: author.createdAt,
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
              likes: post.likes,
            }}
          />
        );
      })}
      {loading && <span className="loader"></span>}
      <div ref={loadMoreRef} className="h-1 w-full" />
      {!loading && posts.length === 0 && (
        <p>
          {collectionId
            ? "Această colecție este goală."
            : saved
            ? "Nu ai postări salvate."
            : tab === "following"
              ? "Nu urmărești încă pe nimeni sau nu există postări."
              : "Nu există postări de afișat."}
        </p>
      )}
      {!hasMore && posts.length > 0 && (
        <p>Acestea au fost toate postarile.</p>
      )}
    </div>
  );
}
