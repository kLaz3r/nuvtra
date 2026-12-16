"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Topic = { tag: string; count: number };

export function TrendingTopics() {
  const [topics, setTopics] = useState<Topic[]>([]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const res = await fetch("/api/posts/trending?limit=8");
        if (!res.ok) return;
        const data = (await res.json()) as { topics: Topic[] };
        if (!cancelled) setTopics(data.topics);
      } catch (error) {
        console.error(error);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  if (topics.length === 0) return null;

  return (
    <aside className="w-full rounded-lg border border-primary/30 bg-background p-4 shadow-post">
      <h2 className="mb-3 text-lg font-semibold text-primary">
        Subiecte în tendințe
      </h2>
      <ul className="flex flex-col gap-2">
        {topics.map((topic) => (
          <li key={topic.tag}>
            <Link
              href={`/search?q=${encodeURIComponent(`#${topic.tag}`)}`}
              className="flex items-center justify-between gap-2 rounded-md px-2 py-1 text-sm transition-all duration-200 hover:translate-x-0.5 hover:bg-primary/10"
            >
              <span className="font-medium">#{topic.tag}</span>
              <span className="text-xs text-text-muted">{topic.count}</span>
            </Link>
          </li>
        ))}
      </ul>
    </aside>
  );
}
