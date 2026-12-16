"use client";

import { Send, X } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { FollowSuggestions } from "~/components/FollowSuggestions";
import { ImageUploadButton } from "~/components/ImageUploadButton";
import InfinitePosts from "~/components/InfinitePosts.client";
import { StoriesBar } from "~/components/StoriesBar";
import { TrendingTopics } from "~/components/TrendingTopics";
import { Avatar, AvatarFallback, AvatarImage } from "~/components/ui/avatar";
import { IconButton } from "~/components/ui/icon-button";
import { useSession } from "~/lib/auth-client";
import { getDisplayName } from "~/lib/user";

export type FormData = {
  bodyText: string;
  mediaUrls: string[];
};

type User = {
  id: string;
  name: string;
  username: string;
  email: string;
  bio: string;
  createdAt: string;
  location: string;
  avatar: string | null;
};

type FeedTab = "for-you" | "following";

const FeedPage = () => {
  const { data: session } = useSession();
  const sessionUser = session?.user as
    | {
        id: string;
        username?: string | null;
        name?: string | null;
        email?: string | null;
        avatar?: string | null;
        image?: string | null;
      }
    | undefined;
  const currentUser: User | null = sessionUser
    ? {
        id: sessionUser.id,
        name: sessionUser.name ?? sessionUser.username ?? "user",
        username: sessionUser.username ?? sessionUser.name ?? "user",
        email: sessionUser.email ?? "",
        bio: "",
        createdAt: "",
        location: "",
        avatar: sessionUser.avatar ?? sessionUser.image ?? null,
      }
    : null;
  const [activeTab, setActiveTab] = useState<FeedTab>("for-you");

  if (!currentUser) return null;

  return (
    <div className="flex min-h-screen flex-col items-center justify-start gap-4 bg-background px-3 py-4 text-text sm:px-4 sm:py-6">
      <div className="grid w-full max-w-[1360px] grid-cols-1 justify-items-center gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,650px)_minmax(0,1fr)] xl:items-start xl:justify-items-stretch xl:gap-6">
        <div className="hidden xl:block" aria-hidden="true" />
        <div className="flex w-full max-w-[500px] flex-col items-center gap-4 md:max-w-[650px]">
          <StoriesBar />
          <CreatePost currentUser={currentUser} />
          <div className="flex w-full items-center justify-center gap-2 rounded-lg border border-primary/30 p-1">
            <button
              type="button"
              onClick={() => setActiveTab("for-you")}
              className={`flex-1 rounded-md px-4 py-2 text-sm font-semibold transition-all duration-200 active:scale-[0.98] ${
                activeTab === "for-you"
                  ? "bg-primary text-background"
                  : "text-text-muted hover:bg-primary/10"
              }`}
            >
              Pentru tine
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("following")}
              className={`flex-1 rounded-md px-4 py-2 text-sm font-semibold transition-all duration-200 active:scale-[0.98] ${
                activeTab === "following"
                  ? "bg-primary text-background"
                  : "text-text-muted hover:bg-primary/10"
              }`}
            >
              Urmărești
            </button>
          </div>
          <InfinitePosts key={activeTab} tab={activeTab} />
        </div>
        <div className="w-full max-w-[500px] md:max-w-[650px] xl:sticky xl:top-4 xl:max-w-[300px]">
          <TrendingTopics />
          <FollowSuggestions />
        </div>
      </div>
    </div>
  );
};

const CreatePost = ({ currentUser }: { currentUser: User }) => {
  const [formData, setFormData] = useState<FormData>({
    bodyText: "",
    mediaUrls: [],
  });
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.bodyText.trim()) {
      setError("Scrie ceva înainte de posta.");
      return;
    }
    setError(null);
    try {
      const response = await fetch("/api/posts/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bodyText: formData.bodyText,
          mediaUrls: formData.mediaUrls,
          image: formData.mediaUrls[0] ?? null,
          status: "published",
          scheduledAt: null,
        }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(data.error ?? "Failed to create post");
      }
      window.location.reload();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Postarea nu a putut fi creată. Încearcă din nou.",
      );
    }
  };

  return (
    <div className="flex w-full max-w-[500px] flex-col items-start justify-start gap-4 rounded-lg bg-background p-4 shadow-post sm:p-6 md:max-w-[650px]">
      <div className="flex w-full items-center justify-between">
        <div className="flex items-center gap-4">
          <Avatar>
            <AvatarImage src={currentUser.avatar ?? "/default-avatar.png"} />
            <AvatarFallback>
              {getDisplayName(currentUser.name, currentUser.username)[0]}
            </AvatarFallback>
          </Avatar>
          <div className="flex flex-col">
            <h2 className="text-lg font-semibold">
              {getDisplayName(currentUser.name, currentUser.username)}
            </h2>
            <span className="text-xs text-text-muted">
              @{currentUser.username}
            </span>
          </div>
        </div>
      </div>
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="flex w-full flex-col items-start justify-start gap-2"
      >
        <textarea
          placeholder="La ce te gandesti? Folosește #hashtag sau @mention"
          value={formData.bodyText}
          maxLength={5000}
          onChange={(e) =>
            setFormData((prev) => ({ ...prev, bodyText: e.target.value }))
          }
          className="h-32 w-full rounded-lg border border-primary bg-background p-4 text-text outline-none"
        ></textarea>

        {formData.mediaUrls.length > 0 && (
          <div className="grid w-full grid-cols-2 gap-2">
            {formData.mediaUrls.map((url, index) => (
              <div
                key={`${url}-${index}`}
                className="relative h-40 w-full overflow-hidden rounded-md"
              >
                <Image
                  src={url}
                  alt={`media ${index + 1}`}
                  fill
                  sizes="(max-width: 768px) 50vw, 325px"
                  quality={75}
                  style={{ objectFit: "cover" }}
                />
                <IconButton
                  label="Șterge imaginea"
                  variant="destructive"
                  size="sm"
                  wrapperClassName="absolute right-1 top-1 z-10"
                  onClick={() =>
                    setFormData((prev) => ({
                      ...prev,
                      mediaUrls: prev.mediaUrls.filter((_, i) => i !== index),
                    }))
                  }
                  className="border-transparent bg-background/80"
                >
                  <X />
                </IconButton>
              </div>
            ))}
          </div>
        )}

        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          {formData.mediaUrls.length < 4 ? (
            <ImageUploadButton
              readyText={
                formData.mediaUrls.length === 0
                  ? "Încarcă poza"
                  : "Adaugă încă o poză"
              }
              onUploadComplete={(url) => {
                setError(null);
                setFormData((prev) => ({
                  ...prev,
                  mediaUrls: [...prev.mediaUrls, url].slice(0, 4),
                }));
              }}
              onUploadError={(message) => setError(message)}
              className="text-[rgb(var(--background))]"
            />
          ) : (
            <span className="text-xs text-text-muted">Maximum 4 imagini</span>
          )}
          <IconButton
            type="submit"
            label="Posteaza"
            variant="primary"
            size="md"
          >
            <Send />
          </IconButton>
        </div>
        {error && <p className="text-sm text-error">{error}</p>}
      </form>
    </div>
  );
};

export default FeedPage;
