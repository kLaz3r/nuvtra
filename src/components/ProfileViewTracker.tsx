"use client";

import { useEffect } from "react";
import { useSession } from "~/lib/auth-client";

export function ProfileViewTracker({ userId }: { userId: string }) {
  const { data: session } = useSession();
  const viewerId = session?.user.id;

  useEffect(() => {
    if (!viewerId || viewerId === userId) return;
    void fetch("/api/profile/view", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId }),
    }).catch(() => undefined);
  }, [userId, viewerId]);

  return null;
}
