"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Post } from "~/components/Post";
import { mapApiPostToPost, type ApiPost as PostType } from "~/lib/post-mapper";

export function ProfilePosts({
  initialPosts,
  initialCursor,
  userId,
}: {
  initialPosts: PostType[];
  initialCursor: string | null;
  userId: string;
}) {
  const [posts, setPosts] = useState<PostType[]>(initialPosts);
  const [cursor, setCursor] = useState<string | null>(initialCursor);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const loadingRef = useRef(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const loadMore = useCallback(async () => {
    if (!cursor || loadingRef.current) return;
    loadingRef.current = true;
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ userId, cursor, limit: "20" });
      const res = await fetch(`/api/users/posts?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to load posts");
      const data = (await res.json()) as {
        posts: PostType[];
        nextCursor: string | null;
      };
      if (!mountedRef.current) return;
      setPosts((prev) => {
        const existing = new Set(prev.map((post) => post.id));
        return [
          ...prev,
          ...data.posts.filter((post) => !existing.has(post.id)),
        ];
      });
      setCursor(data.nextCursor);
    } catch {
      if (mountedRef.current) {
        setError("Nu am putut încărca postările. Încearcă din nou.");
      }
    } finally {
      loadingRef.current = false;
      if (mountedRef.current) setLoading(false);
    }
  }, [cursor, userId]);

  if (posts.length === 0) {
    return (
      <p className="w-full text-center text-sm text-text-muted">
        Nu există postări.
      </p>
    );
  }

  return (
    <div className="flex w-full flex-col items-center gap-4">
      {posts.map((post) => (
        <Post key={post.id} post={mapApiPostToPost(post)} />
      ))}
      {error && (
        <p role="alert" className="text-sm text-error">
          {error}
        </p>
      )}
      {cursor && (
        <button
          type="button"
          onClick={() => void loadMore()}
          disabled={loading}
          className="rounded-md border border-primary/60 px-3 py-1.5 text-sm font-semibold text-primary transition-colors hover:bg-primary/10 disabled:opacity-50"
        >
          {loading ? "Se încarcă..." : "Încarcă mai multe postări"}
        </button>
      )}
    </div>
  );
}
