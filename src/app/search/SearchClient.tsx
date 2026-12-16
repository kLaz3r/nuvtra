"use client";

import { ChevronDown, Loader2, UserPlus } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { type Post, Post as PostComponent, type User } from "~/components/Post";
import { Avatar, AvatarFallback, AvatarImage } from "~/components/ui/avatar";
import { CountryLabel } from "~/components/CountryLabel";
import { IconButton } from "~/components/ui/icon-button";
import { VerifiedBadge } from "~/components/VerifiedBadge";
import { Input } from "~/components/ui/input";
import { getDisplayName } from "~/lib/user";

type UsersResponse = { users: User[]; nextCursor: string | null };

type RawPost = {
  id: string;
  content: string;
  imageUrl: string | null;
  mediaUrls?: string[];
  pinned?: boolean;
  timestamp: string;
  author: {
    id: string;
    name?: string | null;
    username: string;
    email?: string;
    bio: string | null;
    location: string | null;
    avatar: string | null;
    verified?: boolean;
    createdAt: string;
  };
  comments?: {
    id: string;
    content: string;
    timestamp: string;
    authorId: string;
    author: {
      id: string;
      name?: string | null;
      username: string;
      avatar: string | null;
      location: string | null;
    };
  }[];
  commentsCount?: number;
  likes?: { id: string; userId: string; postId: string }[];
  likesCount?: number;
  likedByMe?: boolean;
};

type PostsResponse = { posts: RawPost[]; nextCursor: string | null };

function mapPost(raw: RawPost): Post {
  return {
    id: raw.id,
    content: raw.content,
    imageUrl: raw.imageUrl,
    mediaUrls: raw.mediaUrls,
    pinned: raw.pinned,
    createdAt: new Date(raw.timestamp),
    author: {
      ...raw.author,
      email: raw.author.email ?? "",
      createdAt: raw.author.createdAt,
    },
    commentsCount: raw.commentsCount ?? (raw.comments ?? []).length,
    comments: (raw.comments ?? []).map((comment) => ({
      id: comment.id,
      content: comment.content,
      timestamp: new Date(comment.timestamp),
      authorId: comment.authorId,
      postId: raw.id,
      author: {
        id: comment.author.id,
        name: comment.author.name,
        username: comment.author.username,
        avatar: comment.author.avatar,
        location: comment.author.location,
      },
    })),
    likes: raw.likes ?? [],
    likesCount: raw.likesCount ?? raw.likes?.length ?? 0,
    likedByMe: raw.likedByMe ?? false,
  };
}

export function SearchClient({ initialQuery }: { initialQuery: string }) {
  const [query, setQuery] = useState(initialQuery);
  const [debouncedQuery, setDebouncedQuery] = useState(initialQuery.trim());
  const [users, setUsers] = useState<User[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [usersCursor, setUsersCursor] = useState<string | null>(null);
  const [postsCursor, setPostsCursor] = useState<string | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [loadingMoreUsers, setLoadingMoreUsers] = useState(false);
  const [loadingMorePosts, setLoadingMorePosts] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query.trim());
    }, 350);
    return () => clearTimeout(timer);
  }, [query]);

  const hasQuery = useMemo(() => debouncedQuery.length > 0, [debouncedQuery]);

  useEffect(() => {
    if (!hasQuery) {
      setUsers([]);
      setPosts([]);
      setUsersCursor(null);
      setPostsCursor(null);
      setError(null);
      return;
    }
    const controller = new AbortController();
    const run = async () => {
      setIsSearching(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          searchQuery: debouncedQuery,
          limit: "10",
        });
        const [usersRes, postsRes] = await Promise.all([
          fetch(`/api/search/users?${params.toString()}`, {
            signal: controller.signal,
          }),
          fetch(`/api/search/posts?${params.toString()}`, {
            signal: controller.signal,
          }),
        ]);
        if (!usersRes.ok || !postsRes.ok) {
          throw new Error("Search request failed");
        }
        const usersData = (await usersRes.json()) as UsersResponse;
        const postsData = (await postsRes.json()) as PostsResponse;
        setUsers(usersData.users);
        setUsersCursor(usersData.nextCursor);
        setPosts(postsData.posts.map(mapPost));
        setPostsCursor(postsData.nextCursor);
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          console.error(err);
          setError("Căutarea a eșuat. Încearcă din nou.");
        }
      } finally {
        if (!controller.signal.aborted) setIsSearching(false);
      }
    };
    void run();
    return () => controller.abort();
  }, [debouncedQuery, hasQuery]);

  const loadMoreUsers = async () => {
    if (!usersCursor || loadingMoreUsers) return;
    setLoadingMoreUsers(true);
    try {
      const params = new URLSearchParams({
        searchQuery: debouncedQuery,
        limit: "10",
        cursor: usersCursor,
      });
      const res = await fetch(`/api/search/users?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to load users");
      const data = (await res.json()) as UsersResponse;
      setUsers((prev) => {
        const existing = new Set(prev.map((user) => user.id));
        return [...prev, ...data.users.filter((u) => !existing.has(u.id))];
      });
      setUsersCursor(data.nextCursor);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingMoreUsers(false);
    }
  };

  const loadMorePosts = async () => {
    if (!postsCursor || loadingMorePosts) return;
    setLoadingMorePosts(true);
    try {
      const params = new URLSearchParams({
        searchQuery: debouncedQuery,
        limit: "10",
        cursor: postsCursor,
      });
      const res = await fetch(`/api/search/posts?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to load posts");
      const data = (await res.json()) as PostsResponse;
      setPosts((prev) => {
        const existing = new Set(prev.map((post) => post.id));
        return [
          ...prev,
          ...data.posts.map(mapPost).filter((post) => !existing.has(post.id)),
        ];
      });
      setPostsCursor(data.nextCursor);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingMorePosts(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="relative mx-auto w-full max-w-xl">
        <div className="absolute inset-0 rounded-md bg-gradient-to-r from-primary to-secondary" />
        <Input
          aria-label="Caută utilizatori sau postări"
          placeholder="Caută utilizatori sau postări..."
          className="relative m-[1px] w-[calc(100%-2px)] bg-background"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </div>

      {!hasQuery ? (
        <p className="text-center text-lg text-text-muted">
          Scrie un termen pentru a căuta utilizatori și postări.
        </p>
      ) : (
        <>
          <h1 className="text-2xl font-bold">
            Rezultate pentru &quot;{debouncedQuery}&quot;
          </h1>
          {error && <p className="text-error">{error}</p>}
          {isSearching && (
            <div className="flex justify-center">
              <span className="loader"></span>
            </div>
          )}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <div>
              <h2 className="mb-2 text-xl font-semibold">Utilizatori</h2>
              {!isSearching && users.length === 0 ? (
                <p>Nu am găsit utilizatori.</p>
              ) : (
                <div className="space-y-4">
                  {users.map((user) => (
                    <Link key={user.id} href={`/user/${user.id}`}>
                      <div className="relative rounded bg-gradient-to-r from-primary to-secondary p-[1px]">
                        <div className="flex items-center gap-4 rounded bg-background p-4">
                          <Avatar className="h-12 w-12">
                            <AvatarImage
                              className="h-12 w-12"
                              src={user.avatar ?? "/default-avatar.png"}
                            />
                            <AvatarFallback className="h-12 w-12 text-xl">
                              {getDisplayName(user.name, user.username)[0]}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <h3 className="truncate font-semibold">
                                {getDisplayName(user.name, user.username)}
                              </h3>
                              {user.verified && <VerifiedBadge />}
                            </div>
                            <p className="text-xs text-text-muted">
                              @{user.username}
                            </p>
                            {user.bio && (
                              <p className="text-muted text-sm">{user.bio}</p>
                            )}
                            {user.location && (
                              <p className="text-sm text-text-muted">
                                <CountryLabel location={user.location} />
                              </p>
                            )}
                          </div>
                        </div>
                      </div>
                    </Link>
                  ))}
                  {usersCursor && (
                    <IconButton
                      label={
                        loadingMoreUsers
                          ? "Se încarcă..."
                          : "Mai mulți utilizatori"
                      }
                      variant="outline"
                      size="md"
                      wrapperClassName="w-full"
                      className="w-full"
                      onClick={() => void loadMoreUsers()}
                      disabled={loadingMoreUsers}
                      tooltipSide="top"
                    >
                      {loadingMoreUsers ? (
                        <Loader2 className="animate-spin" />
                      ) : (
                        <UserPlus />
                      )}
                    </IconButton>
                  )}
                </div>
              )}
            </div>

            <div>
              <h2 className="mb-2 text-xl font-semibold">Postări</h2>
              {!isSearching && posts.length === 0 ? (
                <p>Nu am găsit postări.</p>
              ) : (
                <div className="space-y-4">
                  {posts.map((post) => (
                    <PostComponent key={post.id} post={post} />
                  ))}
                  {postsCursor && (
                    <IconButton
                      label={
                        loadingMorePosts
                          ? "Se încarcă..."
                          : "Mai multe postări"
                      }
                      variant="outline"
                      size="md"
                      wrapperClassName="w-full"
                      className="w-full"
                      onClick={() => void loadMorePosts()}
                      disabled={loadingMorePosts}
                      tooltipSide="top"
                    >
                      {loadingMorePosts ? (
                        <Loader2 className="animate-spin" />
                      ) : (
                        <ChevronDown />
                      )}
                    </IconButton>
                  )}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
