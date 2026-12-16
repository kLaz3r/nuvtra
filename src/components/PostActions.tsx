"use client";

import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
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
      <div className="flex flex-wrap items-center gap-1.5 text-xs sm:gap-2 sm:text-sm">
        <button
          type="button"
          onClick={() => void handlePin()}
          disabled={isPending}
          className="rounded-md border border-primary/60 px-2 py-1 text-xs font-semibold text-primary transition-all duration-150 hover:bg-primary/10 active:scale-95 disabled:opacity-50"
        >
          {pinned ? "Anulează fixarea" : "Fixează"}
        </button>
        <button
          type="button"
          onClick={() => {
            setText(content);
            setIsOpen(true);
          }}
          disabled={isPending}
          className="rounded-md border border-primary/60 px-2 py-1 text-xs font-semibold text-primary transition-all duration-150 hover:bg-primary/10 active:scale-95 disabled:opacity-50"
        >
          Editează
        </button>
        <button
          type="button"
          onClick={() => void handleDelete()}
          disabled={isPending}
          className="rounded-md border border-red-500/60 px-2 py-1 text-xs font-semibold text-red-400 hover:bg-red-500/10 disabled:opacity-50"
        >
          Șterge
        </button>
      </div>

      {isOpen && (
        <div className="fixed inset-0 z-50 flex animate-fade-in items-center justify-center bg-black/70 p-4">
          <form
            onSubmit={(e) => void handleSave(e)}
            className="flex w-full max-w-lg animate-scale-in flex-col gap-4 rounded-lg border border-primary/50 bg-background p-6 text-text"
          >
            <h2 className="text-xl font-semibold">Editează postarea</h2>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={5000}
              required
              className="h-40 w-full rounded-lg border border-primary bg-background p-4 text-text outline-none"
            />
            {error && <p className="text-sm text-error">{error}</p>}
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                disabled={isPending}
                className="rounded-md border border-primary px-4 py-2 font-semibold text-primary disabled:opacity-50"
              >
                Anulează
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="rounded-md bg-primary px-4 py-2 font-bold text-background disabled:opacity-50"
              >
                {isPending ? "Se salvează..." : "Salvează"}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
