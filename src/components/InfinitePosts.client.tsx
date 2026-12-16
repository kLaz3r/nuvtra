"use client";

import dynamic from "next/dynamic";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  mapApiPostToPost,
  type ApiPost as PostType,
} from "~/lib/post-mapper";

export type { ApiPost as PostType } from "~/lib/post-mapper";

const Post = dynamic(
  () => import("~/components/Post").then((mod) => mod.Post),
  { ssr: true },
);

type PostsResponse = {
  posts: PostType[];
  nextCursor: string | null;
};

export default function InfinitePosts({
  tab,
  saved = false,
  collectionId,
  newPost = null,
}: {
  tab?: "for-you" | "following";
  saved?: boolean;
  collectionId?: string;
  newPost?: PostType | null;
} = {}) {
  const [posts, setPosts] = useState<PostType[]>([]);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const observer = useRef<IntersectionObserver | null>(null);
  const loadMoreRef = useRef<HTMLDivElement>(null);
  const cursorRef = useRef<string | null>(null);
  const loadingRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      abortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (!newPost) return;
    setPosts((prev) =>
      prev.some((post) => post.id === newPost.id) ? prev : [newPost, ...prev],
    );
  }, [newPost]);

  const loadPosts = useCallback(async () => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    setLoading(true);
    setError(null);
    const limit = 10;
    const cursor = cursorRef.current;
    const controller = new AbortController();
    abortRef.current = controller;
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
      const res = await fetch(`${endpoint}?${params.toString()}`, {
        signal: controller.signal,
      });
      if (!res.ok) throw new Error("Failed to fetch posts");
      const data = (await res.json()) as PostsResponse;
      if (!mountedRef.current) return;

      setPosts((prevPosts) => {
        const existing = new Set(prevPosts.map((post) => post.id));
        const newPosts = data.posts.filter((post) => !existing.has(post.id));
        return [...prevPosts, ...newPosts];
      });
      cursorRef.current = data.nextCursor;
      setHasMore(Boolean(data.nextCursor));
    } catch (err) {
      if ((err as Error).name === "AbortError") return;
      console.error(err);
      if (mountedRef.current) {
        setError("Nu am putut încărca postările. Încearcă din nou.");
      }
    } finally {
      loadingRef.current = false;
      if (mountedRef.current) setLoading(false);
    }
  }, [collectionId, saved, tab]);

  useEffect(() => {
    cursorRef.current = null;
    setPosts([]);
    setHasMore(true);
    setError(null);
    void loadPosts();
  }, [loadPosts]);

  useEffect(() => {
    if (loading || !hasMore || error) return;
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
  }, [loading, hasMore, loadPosts, error]);

  return (
    <div className="flex w-full max-w-[650px] flex-col items-center gap-4">
      {posts.map((post) => (
        <Post key={post.id} post={mapApiPostToPost(post)} />
      ))}
      {loading && <span className="loader"></span>}
      <div ref={loadMoreRef} className="h-1 w-full" />
      {error && !loading && (
        <div className="flex flex-col items-center gap-2 py-2 text-sm text-error">
          <p role="alert">{error}</p>
          <button
            type="button"
            onClick={() => void loadPosts()}
            className="rounded-md border border-primary/60 px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary/10"
          >
            Reîncearcă
          </button>
        </div>
      )}
      {!loading && !error && posts.length === 0 && (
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
      {!hasMore && !error && posts.length > 0 && (
        <p>Acestea au fost toate postările.</p>
      )}
    </div>
  );
}
