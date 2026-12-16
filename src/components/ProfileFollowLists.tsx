"use client";

import { X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "~/components/ui/avatar";
import { CountryLabel } from "~/components/CountryLabel";
import { IconButton } from "~/components/ui/icon-button";
import { getDisplayName } from "~/lib/user";

type FollowUser = {
  id: string;
  name: string;
  username: string;
  avatar: string | null;
  location: string | null;
};

export function ProfileFollowLists({
  followerCount,
  followingCount,
  followers,
  following,
  canViewContent = true,
  userId,
}: {
  followerCount: number;
  followingCount: number;
  followers?: FollowUser[];
  following?: FollowUser[];
  canViewContent?: boolean;
  userId?: string;
}) {
  const [openList, setOpenList] = useState<"followers" | "following" | null>(
    null,
  );
  const [remoteFollowers, setRemoteFollowers] = useState<FollowUser[]>([]);
  const [remoteFollowing, setRemoteFollowing] = useState<FollowUser[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!openList) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenList(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [openList]);

  const fetchPage = useCallback(
    async (listType: "followers" | "following", cursor?: string | null) => {
      if (!userId) return;
      setIsLoading(true);
      setLoadError(null);
      try {
        const params = new URLSearchParams({ userId, type: listType });
        if (cursor) params.set("cursor", cursor);
        const response = await fetch(`/api/users/follows?${params.toString()}`);
        if (!response.ok) throw new Error("Failed to load list");
        const data = (await response.json()) as {
          users: FollowUser[];
          nextCursor: string | null;
        };
        const append = Boolean(cursor);
        if (listType === "followers") {
          setRemoteFollowers((prev) => {
            if (!append) return data.users;
            const existing = new Set(prev.map((person) => person.id));
            return [
              ...prev,
              ...data.users.filter((person) => !existing.has(person.id)),
            ];
          });
        } else {
          setRemoteFollowing((prev) => {
            if (!append) return data.users;
            const existing = new Set(prev.map((person) => person.id));
            return [
              ...prev,
              ...data.users.filter((person) => !existing.has(person.id)),
            ];
          });
        }
        setNextCursor(data.nextCursor);
        setHasLoaded(true);
      } catch {
        setLoadError("Nu am putut încărca lista.");
      } finally {
        setIsLoading(false);
      }
    },
    [userId],
  );

  useEffect(() => {
    if (!openList) return;
    const provided = openList === "followers" ? followers : following;
    if (provided || !userId) return;
    setRemoteFollowers([]);
    setRemoteFollowing([]);
    setNextCursor(null);
    setHasLoaded(false);
    void fetchPage(openList);
  }, [openList, followers, following, userId, fetchPage]);

  const isFollowers = openList === "followers";
  const list = isFollowers
    ? (followers ?? remoteFollowers)
    : (following ?? remoteFollowing);
  const title = isFollowers ? "Urmăritori" : "Urmăriți";
  const count = isFollowers ? followerCount : followingCount;

  return (
    <>
      <div className="flex w-full flex-wrap items-center gap-4">
        <button
          type="button"
          onClick={() => setOpenList("followers")}
          className="text-lg font-normal transition-colors hover:text-primary"
        >
          Urmăritori{" "}
          <span className="font-semibold text-primary">{followerCount}</span>
        </button>
        <button
          type="button"
          onClick={() => setOpenList("following")}
          className="text-lg font-normal transition-colors hover:text-primary"
        >
          Urmăriți{" "}
          <span className="font-semibold text-primary">{followingCount}</span>
        </button>
      </div>

      {openList && (
        <div
          className="fixed inset-0 z-50 flex animate-fade-in items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={title}
          onClick={() => setOpenList(null)}
        >
          <div
            className="flex max-h-[80vh] w-full max-w-md animate-scale-in flex-col overflow-hidden rounded-lg border border-primary/30 bg-background text-text shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-primary/20 px-4 py-3">
              <h2 className="flex items-center gap-2 text-lg font-semibold">
                {title}
                <span className="text-sm font-normal text-text-muted">
                  {count}
                </span>
              </h2>
              <IconButton
                label="Închide"
                variant="ghost"
                size="sm"
                onClick={() => setOpenList(null)}
              >
                <X />
              </IconButton>
            </div>

            <div className="flex flex-col gap-1 overflow-y-auto p-2">
              {isLoading && !hasLoaded ? (
                <div className="flex justify-center p-4">
                  <span className="loader"></span>
                </div>
              ) : loadError ? (
                <p role="alert" className="p-4 text-center text-sm text-error">
                  {loadError}
                </p>
              ) : !canViewContent ? (
                <p className="p-4 text-center text-sm text-text-muted">
                  Acest cont este privat.
                </p>
              ) : list.length === 0 ? (
                <p className="p-4 text-center text-sm text-text-muted">
                  {isFollowers
                    ? "Acest utilizator nu are urmăritori."
                    : "Acest utilizator nu urmărește pe nimeni."}
                </p>
              ) : (
                <>
                  {list.map((person) => (
                    <Link
                      key={person.id}
                      href={`/user/${person.id}`}
                      onClick={() => setOpenList(null)}
                      className="flex items-center gap-3 rounded-md p-2 transition-colors hover:bg-primary/10"
                    >
                      <Avatar>
                        <AvatarImage
                          src={person.avatar ?? "/default-avatar.png"}
                          alt={getDisplayName(person.name, person.username)}
                        />
                        <AvatarFallback>
                          {getDisplayName(person.name, person.username)[0] ??
                            "U"}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold">
                          {getDisplayName(person.name, person.username)}
                        </p>
                        <p className="flex items-center gap-1.5 truncate text-xs text-text-muted">
                          <span>@{person.username}</span>
                          {person.location && (
                            <CountryLabel
                              location={person.location}
                              showName={false}
                            />
                          )}
                        </p>
                      </div>
                    </Link>
                  ))}
                  {!followers && !following && nextCursor && (
                    <button
                      type="button"
                      disabled={isLoading}
                      onClick={() => void fetchPage(openList, nextCursor)}
                      className="mx-auto mt-2 rounded-md border border-primary/60 px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary/10 disabled:opacity-50"
                    >
                      {isLoading ? "Se încarcă..." : "Încarcă mai mult"}
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
