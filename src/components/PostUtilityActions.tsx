"use client";

import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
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

  const handleToggleSave = async () => {
    if (!session?.user || isPending) return;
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
    <div className="flex items-center gap-3 text-sm">
      <button
        type="button"
        onClick={() => void handleToggleSave()}
        disabled={!session?.user || isPending}
        className={`rounded-md border px-2 py-1 text-xs font-semibold disabled:opacity-50 ${
          saved
            ? "border-primary bg-primary/10 text-primary"
            : "border-primary/40 text-text-muted hover:bg-primary/10"
        }`}
      >
        {saved ? "Salvat" : "Salvează"}
      </button>
      <button
        type="button"
        onClick={() => void handleShare()}
        className="rounded-md border border-primary/40 px-2 py-1 text-xs font-semibold text-text-muted hover:bg-primary/10"
      >
        {copied ? "Copiat!" : "Distribuie"}
      </button>
    </div>
  );
}
