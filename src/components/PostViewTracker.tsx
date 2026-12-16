"use client";

import { useEffect } from "react";
import { useSession } from "~/lib/auth-client";

export function PostViewTracker({ postId }: { postId: string }) {
  const { data: session } = useSession();
  const userId = session?.user.id;

  useEffect(() => {
    if (!userId) return;
    const key = `nuvtra:viewed:${postId}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    void fetch("/api/posts/view", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ postId }),
    }).catch(() => undefined);
  }, [postId, userId]);

  return null;
}
