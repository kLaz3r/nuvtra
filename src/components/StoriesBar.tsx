"use client";

import { Loader2, Send, Trash2, X } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ImageUploadButton } from "~/components/ImageUploadButton";
import { Avatar, AvatarFallback, AvatarImage } from "~/components/ui/avatar";
import { IconButton } from "~/components/ui/icon-button";
import { Input } from "~/components/ui/input";
import { useSession } from "~/lib/auth-client";
import { getDisplayName } from "~/lib/user";
import { VerifiedBadge } from "~/components/VerifiedBadge";

type Story = {
  id: string;
  authorId: string;
  imageUrl: string;
  caption: string | null;
  expiresAt: string;
  createdAt: string;
  author: {
    id: string;
    name?: string | null;
    username: string;
    avatar: string | null;
    verified: boolean;
  };
};

export function StoriesBar() {
  const { data: session } = useSession();
  const router = useRouter();
  const [stories, setStories] = useState<Story[]>([]);
  const [selected, setSelected] = useState<Story | null>(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [caption, setCaption] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPosting, setIsPosting] = useState(false);

  const loadStories = useCallback(async () => {
    const res = await fetch("/api/stories");
    if (!res.ok) return;
    const data = (await res.json()) as { stories: Story[] };
    setStories(data.stories);
  }, []);

  useEffect(() => {
    void loadStories();
    const id = setInterval(() => void loadStories(), 60_000);
    return () => clearInterval(id);
  }, [loadStories]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!imageUrl) {
      setError("Încarcă o imagine pentru story.");
      return;
    }
    setIsPosting(true);
    setError(null);
    try {
      const res = await fetch("/api/stories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageUrl, caption }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error ?? "Failed to create story");
      }
      setIsCreateOpen(false);
      setImageUrl(null);
      setCaption("");
      await loadStories();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create story");
    } finally {
      setIsPosting(false);
    }
  };

  const handleDelete = async (storyId: string) => {
    if (!window.confirm("Ștergi acest story?")) return;
    const res = await fetch("/api/stories/delete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ storyId }),
    });
    if (res.ok) {
      setSelected(null);
      await loadStories();
    }
  };

  return (
    <>
      <div className="flex w-full items-start gap-4 overflow-x-auto rounded-lg border border-primary/30 bg-background p-4 shadow-post">
        <button
          type="button"
          onClick={() => {
            if (!session?.user) {
              router.push("/sign-in");
              return;
            }
            setIsCreateOpen(true);
          }}
          className="group flex shrink-0 flex-col items-center gap-1"
        >
          <div className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-dashed border-primary text-2xl font-bold text-primary transition-all duration-200 group-hover:scale-105 group-hover:bg-primary/10">
            +
          </div>
          <span className="text-xs font-semibold">Adaugă story</span>
        </button>
        {stories.map((story) => (
          <button
            key={story.id}
            type="button"
            onClick={() => setSelected(story)}
            className="group flex shrink-0 flex-col items-center gap-1"
          >
            <div className="rounded-full bg-gradient-to-tr from-primary to-secondary p-[2px] transition-transform duration-200 group-hover:scale-105">
              <Avatar className="h-16 w-16 border-2 border-background">
                <AvatarImage
                  src={story.author.avatar ?? "/default-avatar.png"}
                />
                <AvatarFallback>
                  {getDisplayName(story.author.name, story.author.username)[0]?.toUpperCase() ??
                    "U"}
                </AvatarFallback>
              </Avatar>
            </div>
            <span className="max-w-16 truncate text-xs">
              {getDisplayName(story.author.name, story.author.username)}
            </span>
          </button>
        ))}
      </div>

      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex animate-fade-in items-center justify-center bg-black/70 p-4">
          <form
            onSubmit={(e) => void handleCreate(e)}
            className="flex w-full max-w-md animate-scale-in flex-col gap-4 rounded-lg border border-primary/50 bg-background p-6 text-text"
          >
            <h2 className="text-xl font-semibold">Story nou (24h)</h2>
            {imageUrl && (
              <div className="relative h-64 w-full overflow-hidden rounded-md">
                <Image
                  src={imageUrl}
                  alt="story preview"
                  fill
                  sizes="(max-width: 768px) 100vw, 448px"
                  quality={75}
                  style={{ objectFit: "contain" }}
                />
              </div>
            )}
            <ImageUploadButton
              readyText={imageUrl ? "Schimbă imaginea" : "Încarcă imaginea"}
              onUploadComplete={setImageUrl}
              onUploadError={setError}
            />
            <Input
              placeholder="Text story (opțional)"
              value={caption}
              maxLength={300}
              onChange={(e) => setCaption(e.target.value)}
            />
            {error && <p className="text-sm text-error">{error}</p>}
            <div className="flex justify-end gap-2">
              <IconButton
                label="Anulează"
                variant="outline"
                size="md"
                tooltipSide="top"
                onClick={() => setIsCreateOpen(false)}
              >
                <X />
              </IconButton>
              <IconButton
                type="submit"
                label={isPosting ? "Se postează..." : "Publică"}
                variant="primary"
                size="md"
                disabled={isPosting || !imageUrl}
                tooltipSide="top"
              >
                {isPosting ? <Loader2 className="animate-spin" /> : <Send />}
              </IconButton>
            </div>
          </form>
        </div>
      )}

      {selected && (
        <div
          className="fixed inset-0 z-50 flex animate-fade-in items-center justify-center bg-black/80 p-4"
          onClick={() => setSelected(null)}
        >
          <div
            className="relative flex max-h-[90vh] w-full max-w-lg animate-scale-in flex-col gap-3 rounded-lg bg-background p-4 text-text"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Avatar>
                  <AvatarImage
                    src={selected.author.avatar ?? "/default-avatar.png"}
                  />
                  <AvatarFallback>
                    {getDisplayName(
                      selected.author.name,
                      selected.author.username,
                    )[0] ?? "U"}
                  </AvatarFallback>
                </Avatar>
                <span className="flex flex-col">
                  <span className="flex items-center gap-1 font-semibold">
                    {getDisplayName(
                      selected.author.name,
                      selected.author.username,
                    )}
                    {selected.author.verified && <VerifiedBadge />}
                  </span>
                  <span className="text-xs text-text-muted">
                    @{selected.author.username}
                  </span>
                </span>
              </div>
              <div className="flex items-center gap-2">
                {session?.user.id === selected.authorId && (
                  <IconButton
                    label="Șterge"
                    variant="destructive"
                    size="sm"
                    onClick={() => void handleDelete(selected.id)}
                  >
                    <Trash2 />
                  </IconButton>
                )}
                <IconButton
                  label="Închide"
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelected(null)}
                >
                  <X />
                </IconButton>
              </div>
            </div>
            <div className="relative h-[55vh] w-full overflow-hidden rounded-md">
              <Image
                src={selected.imageUrl}
                alt="story"
                fill
                sizes="(max-width: 768px) 100vw, 512px"
                quality={75}
                style={{ objectFit: "contain" }}
              />
            </div>
            {selected.caption && <p>{selected.caption}</p>}
            <p className="text-xs text-text-muted">
              Expiră la{" "}
              {new Date(selected.expiresAt).toLocaleString("ro-RO")}
            </p>
          </div>
        </div>
      )}
    </>
  );
}
