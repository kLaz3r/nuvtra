"use client";

import { UserPlus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "~/components/ui/avatar";
import { CountryLabel } from "~/components/CountryLabel";
import { IconButton } from "~/components/ui/icon-button";
import { VerifiedBadge } from "~/components/VerifiedBadge";
import { useSession } from "~/lib/auth-client";
import { getDisplayName } from "~/lib/user";

type Suggestion = {
  id: string;
  name: string;
  username: string;
  avatar: string | null;
  bio: string | null;
  location: string | null;
  verified: boolean;
  followers: number;
  mutual: number;
};

export function FollowSuggestions() {
  const { data: session } = useSession();
  const router = useRouter();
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
    if (!session?.user) {
      router.push("/sign-in");
      return;
    }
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
                <AvatarFallback>
                  {getDisplayName(suggestion.name, suggestion.username)[0]}
                </AvatarFallback>
              </Avatar>
            </Link>
            <div className="min-w-0 flex-1">
              <Link
                href={`/user/${suggestion.id}`}
                className="flex items-center gap-1 truncate text-sm font-semibold hover:underline"
              >
                {getDisplayName(suggestion.name, suggestion.username)}
                {suggestion.verified && <VerifiedBadge />}
              </Link>
              <p className="flex items-center gap-1 truncate text-xs text-text-muted">
                <span>@{suggestion.username}</span>
                {suggestion.location && (
                  <CountryLabel
                    location={suggestion.location}
                    showName={false}
                  />
                )}
              </p>
              <p className="truncate text-xs text-text-muted">
                {suggestion.mutual > 0
                  ? `${suggestion.mutual} urmăriri comune`
                  : `${suggestion.followers} urmăritori`}
              </p>
            </div>
            <IconButton
              label={
                session?.user
                  ? "Urmărește"
                  : "Autentifică-te pentru a urmări"
              }
              variant="primary"
              size="sm"
              disabled={pendingId === suggestion.id}
              onClick={() => void handleFollow(suggestion.id)}
              tooltipSide="left"
            >
              <UserPlus />
            </IconButton>
          </div>
        ))}
      </div>
    </aside>
  );
}
