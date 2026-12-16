"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { FollowSuggestions } from "~/components/FollowSuggestions";
import { ImageUploadButton } from "~/components/ImageUploadButton";
import InfinitePosts from "~/components/InfinitePosts.client";
import { StoriesBar } from "~/components/StoriesBar";
import { TrendingTopics } from "~/components/TrendingTopics";
import { Avatar, AvatarFallback, AvatarImage } from "~/components/ui/avatar";
import { useSession } from "~/lib/auth-client";

export type FormData = {
  bodyText: string;
  mediaUrls: string[];
  status: "published" | "draft" | "scheduled";
  scheduledAt: string;
};

type User = {
  id: string;
  username: string;
  email: string;
  bio: string;
  createdAt: string;
  location: string;
  avatar: string | null;
};

type FeedTab = "for-you" | "following";

const FeedPage = () => {
  const { data: session, isPending } = useSession();
  const user = session?.user;
  const [loadingState, setLoadingState] = useState(true);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState<FeedTab>("for-you");

  useEffect(() => {
    async function getData() {
      if (isPending || !user) return null;
      try {
        const response = await fetch("/api/users/get", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ userId: user.id }),
        });
        if (!response.ok) throw new Error("Failed to get data");
        const data = (await response.json()) as User;
        setCurrentUser(data);
        setLoadingState(false);
      } catch {
        setCurrentUser(null);
      }
    }
    void getData();
  }, [user, isPending]);

  if (!currentUser || loadingState) return null;

  return (
    <div className="flex min-h-screen flex-col items-center justify-start gap-4 bg-background px-2 py-6 text-text">
      <div className="flex w-full max-w-[1100px] flex-col items-center justify-center gap-6 lg:flex-row lg:items-start">
        <div className="flex w-full max-w-[500px] flex-col items-center gap-4 md:max-w-[650px]">
          <StoriesBar />
          <CreatePost currentUser={currentUser} />
          <div className="flex w-full items-center justify-center gap-2 rounded-lg border border-primary/30 p-1">
            <button
              type="button"
              onClick={() => setActiveTab("for-you")}
              className={`flex-1 rounded-md px-4 py-2 text-sm font-semibold transition-colors ${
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
              className={`flex-1 rounded-md px-4 py-2 text-sm font-semibold transition-colors ${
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
        <div className="w-full max-w-[500px] md:max-w-[650px] lg:sticky lg:top-4 lg:max-w-[300px]">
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
    status: "published",
    scheduledAt: "",
  });
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.bodyText.trim()) {
      setError("Scrie ceva înainte de posta.");
      return;
    }
    if (formData.status === "scheduled" && !formData.scheduledAt) {
      setError("Alege data și ora programării.");
      return;
    }
    setError(null);
    try {
      const scheduledAt =
        formData.status === "scheduled" && formData.scheduledAt
          ? new Date(formData.scheduledAt).toISOString()
          : null;
      const response = await fetch("/api/posts/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          bodyText: formData.bodyText,
          mediaUrls: formData.mediaUrls,
          image: formData.mediaUrls[0] ?? null,
          status: formData.status,
          scheduledAt,
        }),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(data.error ?? "Failed to create post");
      }
      if (formData.status === "published") {
        window.location.reload();
      } else {
        window.location.href = "/creator";
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Postarea nu a putut fi creată. Încearcă din nou.",
      );
    }
  };

  return (
    <div className="flex w-full max-w-[500px] flex-col items-start justify-start gap-4 rounded-lg bg-background p-6 shadow-post md:max-w-[650px]">
      <div className="flex w-full items-center justify-between">
        <div className="flex items-center gap-4">
          <Avatar>
            <AvatarImage src={currentUser.avatar ?? "/default-avatar.png"} />
            <AvatarFallback>{currentUser.username[0]}</AvatarFallback>
          </Avatar>
          <h2 className="text-lg font-semibold">{currentUser.username}</h2>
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
                  style={{ objectFit: "cover" }}
                />
                <button
                  type="button"
                  onClick={() =>
                    setFormData((prev) => ({
                      ...prev,
                      mediaUrls: prev.mediaUrls.filter((_, i) => i !== index),
                    }))
                  }
                  className="absolute right-1 top-1 rounded bg-background/80 px-2 text-xs font-bold text-red-400"
                >
                  ×
                </button>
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
          <button
            type="submit"
            className="flex items-center gap-2 rounded-lg bg-primary px-3 py-2 font-bold text-background"
          >
            {formData.status === "draft"
              ? "Salvează ciorna"
              : formData.status === "scheduled"
                ? "Programează"
                : "Posteaza"}
          </button>
        </div>

        <div className="flex w-full flex-wrap items-center gap-3 text-sm">
          <select
            aria-label="Status postare"
            value={formData.status}
            onChange={(e) =>
              setFormData((prev) => ({
                ...prev,
                status: e.target.value as FormData["status"],
              }))
            }
            className="rounded-md border border-primary/40 bg-background px-2 py-1"
          >
            <option value="published">Publică acum</option>
            <option value="draft">Ciornă</option>
            <option value="scheduled">Programează</option>
          </select>
          {formData.status === "scheduled" && (
            <input
              type="datetime-local"
              aria-label="Data programării"
              value={formData.scheduledAt}
              onChange={(e) =>
                setFormData((prev) => ({
                  ...prev,
                  scheduledAt: e.target.value,
                }))
              }
              className="rounded-md border border-primary/40 bg-background px-2 py-1"
            />
          )}
        </div>
        {error && <p className="text-sm text-error">{error}</p>}
      </form>
    </div>
  );
};

export default FeedPage;
