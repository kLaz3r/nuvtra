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
import type { ApiPost } from "~/lib/post-mapper";
import { getDisplayName } from "~/lib/user";

export type FormData = {
  bodyText: string;
  mediaUrls: string[];
};

export type CurrentUser = {
  id: string;
  name: string;
  username: string;
  email?: string;
  bio?: string;
  createdAt?: string;
  location?: string;
  avatar: string | null;
};

type FeedTab = "for-you" | "following";

const FeedClient = ({ currentUser }: { currentUser: CurrentUser }) => {
  const [activeTab, setActiveTab] = useState<FeedTab>("for-you");
  const [createdPost, setCreatedPost] = useState<ApiPost | null>(null);

  return (
    <div className="flex min-h-screen flex-col items-center justify-start gap-4 bg-background px-3 py-4 text-text sm:px-4 sm:py-6">
      <div className="grid w-full max-w-[1360px] grid-cols-1 justify-items-center gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,650px)_minmax(0,1fr)] xl:items-start xl:justify-items-stretch xl:gap-6">
        <div className="hidden xl:block" aria-hidden="true" />
        <div className="flex w-full max-w-[500px] flex-col items-center gap-4 md:max-w-[650px]">
          <StoriesBar />
          <CreatePost currentUser={currentUser} onCreated={setCreatedPost} />
          <div className="flex w-full items-center justify-center gap-2 rounded-lg border border-primary/30 p-1">
            <button
              type="button"
              onClick={() => setActiveTab("for-you")}
              aria-pressed={activeTab === "for-you"}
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
              aria-pressed={activeTab === "following"}
              className={`flex-1 rounded-md px-4 py-2 text-sm font-semibold transition-all duration-200 active:scale-[0.98] ${
                activeTab === "following"
                  ? "bg-primary text-background"
                  : "text-text-muted hover:bg-primary/10"
              }`}
            >
              Urmărești
            </button>
          </div>
          <InfinitePosts
            key={activeTab}
            tab={activeTab}
            newPost={activeTab === "for-you" ? createdPost : null}
          />
        </div>
        <div className="w-full max-w-[500px] md:max-w-[650px] xl:sticky xl:top-4 xl:max-w-[300px]">
          <TrendingTopics />
          <FollowSuggestions />
        </div>
      </div>
    </div>
  );
};

const CreatePost = ({
  currentUser,
  onCreated,
}: {
  currentUser: CurrentUser;
  onCreated: (post: ApiPost) => void;
}) => {
  const [formData, setFormData] = useState<FormData>({
    bodyText: "",
    mediaUrls: [],
  });
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!formData.bodyText.trim()) {
      setError("Scrie ceva înainte de posta.");
      return;
    }
    setError(null);
    setIsSubmitting(true);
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
        throw new Error(data.error ?? "Postarea nu a putut fi creată.");
      }
      const data = (await response.json()) as {
        post: {
          id: string;
          content: string;
          imageUrl: string | null;
          mediaUrls?: string[];
          pinned?: boolean;
          status?: string;
          hashtags?: string[];
          timestamp?: string;
        };
      };
      const created = data.post;
      onCreated({
        id: created.id,
        content: created.content,
        imageUrl: created.imageUrl,
        mediaUrls: created.mediaUrls ?? [],
        pinned: created.pinned ?? false,
        status: created.status ?? "published",
        timestamp: created.timestamp ?? new Date().toISOString(),
        createdAt: created.timestamp ?? new Date().toISOString(),
        saved: false,
        suggested: false,
        hashtags: created.hashtags ?? [],
        author: {
          id: currentUser.id,
          name: currentUser.name,
          username: currentUser.username,
          email: currentUser.email ?? "",
          bio: currentUser.bio ?? null,
          location: currentUser.location ?? null,
          avatar: currentUser.avatar,
          createdAt: currentUser.createdAt ?? new Date().toISOString(),
        },
        commentsCount: 0,
        likesCount: 0,
        likedByMe: false,
        likes: [],
      });
      setFormData({ bodyText: "", mediaUrls: [] });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Postarea nu a putut fi creată. Încearcă din nou.",
      );
    } finally {
      setIsSubmitting(false);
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
        <label htmlFor="create-post-content" className="sr-only">
          Conținutul postării
        </label>
        <textarea
          id="create-post-content"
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
            label={isSubmitting ? "Se posteaza..." : "Posteaza"}
            variant="primary"
            size="md"
            disabled={isSubmitting}
          >
            <Send />
          </IconButton>
        </div>
        {error && (
          <p role="alert" className="text-sm text-error">
            {error}
          </p>
        )}
      </form>
    </div>
  );
};

export default FeedClient;
