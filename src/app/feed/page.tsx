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
  authorId: string;
  bodyText: string;
  image: string | null;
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
      if (isPending || !user) {
        return null;
      }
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
    authorId: currentUser.id,
    bodyText: "",
    image: null,
  });
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.bodyText.trim()) {
      setError("Scrie ceva înainte de a posta.");
      return;
    }
    setError(null);
    try {
      const response = await fetch("/api/posts/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });
      if (!response.ok) throw new Error("Failed to create post");
      window.location.reload();
    } catch {
      setError("Postarea nu a putut fi creată. Încearcă din nou.");
    }
  };

  const handleChange =
    (field: keyof typeof formData) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setFormData((prev) => ({ ...prev, [field]: e.target.value }));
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
          placeholder="La ce te gandesti?"
          value={formData.bodyText}
          onChange={handleChange("bodyText")}
          className="h-32 w-full rounded-lg border border-primary bg-background p-4 text-text outline-none"
        ></textarea>
        {formData.image && (
          <div className="relative h-96 w-full">
            <Image
              src={formData.image}
              alt="post image"
              fill
              style={{ objectFit: "contain" }}
            />
          </div>
        )}
        <div className="flex w-full items-center justify-between">
          {formData.image === null ? (
            <ImageUploadButton
              onUploadComplete={(url) => {
                setError(null);
                setFormData((prev) => ({ ...prev, image: url }));
              }}
              onUploadError={(message) => setError(message)}
              className="text-[rgb(var(--background))]"
            />
          ) : (
            <button
              type="button"
              onClick={() => setFormData((prev) => ({ ...prev, image: null }))}
              className="text-sm text-primary hover:underline"
            >
              Elimină poza
            </button>
          )}
          <button
            type="submit"
            className="flex items-center gap-2 rounded-lg bg-primary px-3 py-2 font-bold text-background"
          >
            Posteaza
          </button>
        </div>
        {error && <p className="text-sm text-error">{error}</p>}
      </form>
    </div>
  );
};

export default FeedPage;
