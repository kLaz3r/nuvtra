"use client";

import { Bookmark, BookmarkCheck, Check, Share2 } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { IconButton } from "~/components/ui/icon-button";
import { useSession } from "~/lib/auth-client";

export function PostUtilityActions({
  postId,
  initialSaved,
}: {
  postId: string;
  initialSaved: boolean;
}) {
  const { data: session } = useSession();
  const pathname = usePathname();
  const router = useRouter();
  const [saved, setSaved] = useState(initialSaved);
  const [isPending, setIsPending] = useState(false);
  const [copied, setCopied] = useState(false);
  const [collections, setCollections] = useState<{ id: string; name: string }[]>([]);
  const [collectionMessage, setCollectionMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!saved || !session?.user) return;
    void (async () => {
      const res = await fetch("/api/collections");
      if (!res.ok) return;
      const data = (await res.json()) as {
        collections: { id: string; name: string }[];
      };
      setCollections(data.collections);
    })();
  }, [saved, session?.user]);

  const handleAddToCollection = async (collectionId: string) => {
    if (!collectionId) return;
    const res = await fetch("/api/collections/add", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ collectionId, postId }),
    });
    if (res.ok) {
      setCollectionMessage("Adăugat în colecție");
      setTimeout(() => setCollectionMessage(null), 2000);
    }
  };

  const handleToggleSave = async () => {
    if (!session?.user) {
      router.push("/sign-in");
      return;
    }
    if (isPending) return;
    const nextSaved = !saved;
    setSaved(nextSaved);
    setIsPending(true);
    try {
      const res = await fetch(
        nextSaved ? "/api/posts/save" : "/api/posts/unsave",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ postId }),
        },
      );
      if (!res.ok) throw new Error("Failed to update saved state");
      if (pathname === "/saved" && !nextSaved) {
        router.refresh();
        window.location.reload();
      }
    } catch (error) {
      console.error(error);
      setSaved(!nextSaved);
    } finally {
      setIsPending(false);
    }
  };

  const handleShare = async () => {
    const url = `${window.location.origin}/post/${postId}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: "NUVTRA", url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      if ((error as Error).name !== "AbortError") {
        window.prompt("Copiază linkul postării:", url);
      }
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2 text-sm sm:gap-3">
      <IconButton
        label={
          !session?.user
            ? "Autentifică-te pentru a salva"
            : saved
              ? "Salvat"
              : "Salvează"
        }
        variant="outline"
        size="sm"
        onClick={() => void handleToggleSave()}
        disabled={isPending}
        className={
          saved
            ? "border-primary bg-primary/10 text-primary"
            : "border-primary/40 text-text-muted"
        }
      >
        {saved ? <BookmarkCheck /> : <Bookmark />}
      </IconButton>
      <IconButton
        label={copied ? "Copiat!" : "Distribuie"}
        variant="outline"
        size="sm"
        onClick={() => void handleShare()}
        className="border-primary/40 text-text-muted"
      >
        {copied ? <Check /> : <Share2 />}
      </IconButton>
      {saved && collections.length > 0 && (
        <select
          aria-label="Adaugă în colecție"
          defaultValue=""
          onChange={(e) => {
            void handleAddToCollection(e.target.value);
            e.target.value = "";
          }}
          className="rounded-md border border-primary/40 bg-background px-2 py-1 text-xs text-text-muted"
        >
          <option value="">Adaugă în colecție</option>
          {collections.map((collection) => (
            <option key={collection.id} value={collection.id}>
              {collection.name}
            </option>
          ))}
        </select>
      )}
      {collectionMessage && (
        <span className="animate-scale-in text-xs text-primary">{collectionMessage}</span>
      )}
    </div>
  );
}
