"use client";

import { Send, X } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { FollowSuggestions } from "~/components/FollowSuggestions";
import { ImageUploadButton } from "~/components/ImageUploadButton";
import InfinitePosts from "~/components/InfinitePosts.client";
import { StoriesBar } from "~/components/StoriesBar";
import { TrendingTopics } from "~/components/TrendingTopics";
import { Avatar, AvatarFallback, AvatarImage } from "~/components/ui/avatar";
import { IconButton } from "~/components/ui/icon-button";
import type { ApiPost } from "~/lib/post-mapper";
import { t } from "~/lib/i18n";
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

const FeedClient = ({ currentUser }: { currentUser: CurrentUser | null }) => {
  const [activeTab, setActiveTab] = useState<FeedTab>("for-you");
  const [createdPost, setCreatedPost] = useState<ApiPost | null>(null);
  const isGuest = !currentUser;

  return (
    <div className="flex min-h-screen flex-col items-center justify-start gap-4 bg-background px-3 py-4 text-text sm:px-4 sm:py-6">
      <div className="grid w-full max-w-[1360px] grid-cols-1 justify-items-center gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,650px)_minmax(0,1fr)] xl:items-start xl:justify-items-stretch xl:gap-6">
        <div className="hidden xl:block" aria-hidden="true" />
        <div className="flex w-full max-w-[500px] flex-col items-center gap-4 md:max-w-[650px]">
          <StoriesBar />
          {currentUser ? (
            <CreatePost currentUser={currentUser} onCreated={setCreatedPost} />
          ) : (
            <GuestBanner />
          )}
          {isGuest ? (
            <div className="flex w-full items-center justify-center rounded-lg border border-primary/30 p-1">
              <span className="flex-1 rounded-md bg-primary px-4 py-2 text-center text-sm font-semibold text-background">
                {t("feed.tab.forYou")}
              </span>
            </div>
          ) : (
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
                {t("feed.tab.forYou")}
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
                {t("feed.tab.following")}
              </button>
            </div>
          )}
          <InfinitePosts
            key={isGuest ? "guest-for-you" : activeTab}
            tab={isGuest ? "for-you" : activeTab}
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

const GuestBanner = () => (
  <div className="flex w-full flex-col gap-3 rounded-lg border border-primary/30 bg-background p-4 text-sm shadow-post sm:p-5">
    <p className="font-semibold text-primary">{t("feed.guest.title")}</p>
    <p className="text-text-muted">{t("feed.guest.description")}</p>
    <div className="flex flex-wrap gap-2">
      <Link
        href="/sign-in"
        className="rounded-md border border-primary px-3 py-1.5 text-xs font-semibold text-primary transition-colors hover:bg-primary/10"
      >
        Autentifică-te
      </Link>
      <Link
        href="/sign-up"
        className="rounded-md bg-primary px-3 py-1.5 text-xs font-semibold text-background transition-opacity hover:opacity-90"
      >
        Creează cont
      </Link>
    </div>
  </div>
);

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
  const [notice, setNotice] = useState<string | null>(null);
  const [status, setStatus] = useState<"published" | "draft" | "scheduled">(
    "published",
  );
  const [scheduledAt, setScheduledAt] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!formData.bodyText.trim()) {
      setError(t("feed.composer.emptyError"));
      return;
    }
    if (status === "scheduled") {
      if (!scheduledAt || new Date(scheduledAt).getTime() <= Date.now()) {
        setError(t("feed.composer.scheduleError"));
        return;
      }
    }
    setError(null);
    setNotice(null);
    setIsSubmitting(true);
    try {
      const response = await fetch("/api/posts/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bodyText: formData.bodyText,
          mediaUrls: formData.mediaUrls,
          image: formData.mediaUrls[0] ?? null,
          status,
          scheduledAt:
            status === "scheduled" && scheduledAt
              ? new Date(scheduledAt).toISOString()
              : null,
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
          scheduledAt?: string | null;
        };
      };
      const created = data.post;
      if (status !== "published") {
        setFormData({ bodyText: "", mediaUrls: [] });
        setStatus("published");
        setScheduledAt("");
        setNotice(
          status === "draft"
            ? t("feed.composer.draftSaved")
            : t("feed.composer.scheduled"),
        );
        return;
      }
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
      setStatus("published");
      setScheduledAt("");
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
          placeholder={t("feed.composer.placeholder")}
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
                  ? t("feed.upload.button")
                  : t("feed.upload.more")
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
            <span className="text-xs text-text-muted">{t("feed.upload.limit")}</span>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="post-status" className="sr-only">
              Starea postării
            </label>
            <select
              id="post-status"
              value={status}
              onChange={(e) =>
                setStatus(e.target.value as "published" | "draft" | "scheduled")
              }
              className="rounded-md border border-primary/40 bg-background px-2 py-1.5 text-xs text-text outline-none"
            >
              <option value="published">{t("feed.composer.status.published")}</option>
              <option value="draft">{t("feed.composer.status.draft")}</option>
              <option value="scheduled">{t("feed.composer.status.scheduled")}</option>
            </select>
            {status === "scheduled" && (
              <>
                <label htmlFor="post-scheduled-at" className="sr-only">
                  Data și ora programării
                </label>
                <input
                  id="post-scheduled-at"
                  type="datetime-local"
                  value={scheduledAt}
                  min={new Date(Date.now() + 60_000).toISOString().slice(0, 16)}
                  onChange={(e) => setScheduledAt(e.target.value)}
                  required
                  className="rounded-md border border-primary/40 bg-background px-2 py-1.5 text-xs text-text outline-none"
                />
              </>
            )}
            <IconButton
              type="submit"
              label={
                isSubmitting
                  ? t("feed.composer.submitting")
                  : status === "published"
                    ? t("feed.composer.submit.published")
                    : status === "draft"
                      ? t("feed.composer.submit.draft")
                      : t("feed.composer.submit.scheduled")
              }
              variant="primary"
              size="md"
              disabled={isSubmitting}
            >
              <Send />
            </IconButton>
          </div>
        </div>
        {notice && (
          <p role="status" className="text-sm text-primary">
            {notice}
          </p>
        )}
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
