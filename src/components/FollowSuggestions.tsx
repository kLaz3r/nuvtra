"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "~/components/ui/avatar";
import { VerifiedBadge } from "~/components/VerifiedBadge";

type Suggestion = {
  id: string;
  username: string;
  avatar: string | null;
  bio: string | null;
  location: string | null;
  verified: boolean;
  followers: number;
  mutual: number;
};

export function FollowSuggestions() {
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [pendingId, setPendingId] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      const res = await fetch("/api/follow/suggestions?limit=5");
      if (!res.ok) return;
      const data = (await res.json()) as { suggestions: Suggestion[] };
      setSuggestions(data.suggestions);
    };
    void load();
  }, []);

  const handleFollow = async (userId: string) => {
    setPendingId(userId);
    try {
      const res = await fetch("/api/follow/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ followingId: userId }),
      });
      if (res.ok) {
        setSuggestions((prev) => prev.filter((s) => s.id !== userId));
      }
    } finally {
      setPendingId(null);
    }
  };

  if (suggestions.length === 0) return null;

  return (
    <aside className="mt-4 w-full animate-fade-up rounded-lg border border-primary/30 bg-background p-4 shadow-post">
      <h2 className="mb-3 text-lg font-semibold text-primary">
        Sugestii de urmărit
      </h2>
      <div className="flex flex-col gap-3">
        {suggestions.map((suggestion) => (
          <div key={suggestion.id} className="flex items-center gap-3 rounded-md p-1 transition-colors hover:bg-primary/5">
            <Link href={`/user/${suggestion.id}`}>
              <Avatar>
                <AvatarImage
                  src={suggestion.avatar ?? "/default-avatar.png"}
                />
                <AvatarFallback>{suggestion.username[0]}</AvatarFallback>
              </Avatar>
            </Link>
            <div className="min-w-0 flex-1">
              <Link
                href={`/user/${suggestion.id}`}
                className="flex items-center gap-1 truncate text-sm font-semibold hover:underline"
              >
                {suggestion.username}
                {suggestion.verified && <VerifiedBadge />}
              </Link>
              <p className="truncate text-xs text-text-muted">
                {suggestion.mutual > 0
                  ? `${suggestion.mutual} urmăriri comune`
                  : `${suggestion.followers} urmăritori`}
              </p>
            </div>
            <button
              type="button"
              disabled={pendingId === suggestion.id}
              onClick={() => void handleFollow(suggestion.id)}
              className="rounded-md bg-primary px-3 py-1 text-xs font-bold text-background transition-all duration-150 hover:brightness-110 active:scale-95 disabled:opacity-50"
            >
              Urmărește
            </button>
          </div>
        ))}
      </div>
    </aside>
  );
}
