"use client";

import { Loader2, Pencil, Pin, PinOff, Save, Trash2, X } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { IconButton } from "~/components/ui/icon-button";
import { useSession } from "~/lib/auth-client";

export function PostActions({
  postId,
  content,
  authorId,
  pinned = false,
}: {
  postId: string;
  content: string;
  authorId: string;
  pinned?: boolean;
}) {
  const { data: session } = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const [text, setText] = useState(content);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!session?.user || session.user.id !== authorId) {
    return null;
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsPending(true);
    setError(null);
    try {
      const res = await fetch("/api/posts/update", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ postId, content: text }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error ?? "Failed to update post");
      }
      setIsOpen(false);
      window.location.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update post");
    } finally {
      setIsPending(false);
    }
  };

  const handlePin = async () => {
    setIsPending(true);
    setError(null);
    try {
      const res = await fetch("/api/posts/pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ postId, pinned: !pinned }),
      });
      if (!res.ok) throw new Error("Failed to pin post");
      window.location.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to pin post");
      setIsPending(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm("Sigur vrei să ștergi această postare?")) return;
    setIsPending(true);
    setError(null);
    try {
      const res = await fetch("/api/posts/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ postId }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error ?? "Failed to delete post");
      }
      if (pathname.startsWith("/post/")) {
        router.push("/feed");
        router.refresh();
      } else {
        window.location.reload();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete post");
      setIsPending(false);
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
        <IconButton
          label={pinned ? "Anulează fixarea" : "Fixează"}
          variant="outline"
          size="sm"
          onClick={() => void handlePin()}
          disabled={isPending}
        >
          {pinned ? <PinOff /> : <Pin />}
        </IconButton>
        <IconButton
          label="Editează"
          variant="outline"
          size="sm"
          onClick={() => {
            setText(content);
            setIsOpen(true);
          }}
          disabled={isPending}
        >
          <Pencil />
        </IconButton>
        <IconButton
          label="Șterge"
          variant="destructive"
          size="sm"
          onClick={() => void handleDelete()}
          disabled={isPending}
        >
          <Trash2 />
        </IconButton>
      </div>

      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex animate-fade-in items-center justify-center bg-black/70 p-4"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsOpen(false);
          }}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-post-title"
            onSubmit={(e) => void handleSave(e)}
            className="flex w-full max-w-lg animate-scale-in flex-col gap-4 rounded-lg border border-primary/50 bg-background p-6 text-text"
          >
            <h2 id="edit-post-title" className="text-xl font-semibold">
              Editează postarea
            </h2>
            <textarea
              aria-label="Conținutul postării"
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={5000}
              required
              className="h-40 w-full rounded-lg border border-primary bg-background p-4 text-text outline-none"
            />
            {error && <p className="text-sm text-error">{error}</p>}
            <div className="flex justify-end gap-3">
              <IconButton
                label="Anulează"
                variant="outline"
                onClick={() => setIsOpen(false)}
                disabled={isPending}
                tooltipSide="top"
              >
                <X />
              </IconButton>
              <IconButton
                type="submit"
                label={isPending ? "Se salvează..." : "Salvează"}
                variant="primary"
                disabled={isPending}
                tooltipSide="top"
              >
                {isPending ? <Loader2 className="animate-spin" /> : <Save />}
              </IconButton>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
