"use client";

import { Pin, PinOff, Send, Trash2 } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { IconButton } from "~/components/ui/icon-button";

type PostStat = {
  id: string;
  content: string;
  status: "published" | "draft" | "scheduled";
  pinned: boolean;
  timestamp: string;
  scheduledAt: string | null;
  likes: number;
  comments: number;
  views: number;
  bookmarks: number;
};

type GrowthDay = {
  date: string;
  followers: number;
  profileViews: number;
  postViews: number;
};

type Analytics = {
  totals: {
    followers: number;
    profileViews: number;
    posts: number;
    publishedPosts: number;
    draftPosts: number;
    scheduledPosts: number;
    totalViews: number;
    totalLikes: number;
    totalComments: number;
    totalBookmarks: number;
    engagementRate: number;
  };
  posts: PostStat[];
  growth: GrowthDay[];
};

const STATUS_LABEL: Record<PostStat["status"], string> = {
  published: "Publicat",
  draft: "Ciornă",
  scheduled: "Programat",
};

export default function CreatorPage() {
  const [data, setData] = useState<Analytics | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pendingId, setPendingId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/creator/analytics");
    if (!res.ok) {
      setError("Nu s-au putut încărca statisticile.");
      return;
    }
    setData((await res.json()) as Analytics);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handlePublish = async (postId: string) => {
    setPendingId(postId);
    await fetch("/api/posts/publish", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ postId }),
    });
    setPendingId(null);
    await load();
  };

  const handlePin = async (post: PostStat) => {
    setPendingId(post.id);
    await fetch("/api/posts/pin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ postId: post.id, pinned: !post.pinned }),
    });
    setPendingId(null);
    await load();
  };

  const handleDelete = async (postId: string) => {
    if (!window.confirm("Ștergi această postare?")) return;
    setPendingId(postId);
    await fetch("/api/posts/delete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ postId }),
    });
    setPendingId(null);
    await load();
  };

  if (!data) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background text-text">
        <span className="loader"></span>
      </main>
    );
  }

  const maxFollowers = Math.max(1, ...data.growth.map((d) => d.followers));
  const maxProfileViews = Math.max(1, ...data.growth.map((d) => d.profileViews));
  const maxPostViews = Math.max(1, ...data.growth.map((d) => d.postViews));

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[1000px] flex-col gap-6 bg-background px-4 py-6 text-text">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold">Creator Studio</h1>
        <Link
          href="/feed"
          className="rounded-md border border-primary px-4 py-2 text-sm font-semibold text-primary"
        >
          Înapoi la feed
        </Link>
      </div>
      {error && <p className="text-sm text-error">{error}</p>}

      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { label: "Urmăritori", value: data.totals.followers },
          { label: "Vizualizări profil", value: data.totals.profileViews },
          { label: "Vizualizări postări", value: data.totals.totalViews },
          { label: "Aprecieri", value: data.totals.totalLikes },
          { label: "Comentarii", value: data.totals.totalComments },
          { label: "Salvări", value: data.totals.totalBookmarks },
          { label: "Postări publicate", value: data.totals.publishedPosts },
          { label: "Rată engagement", value: `${data.totals.engagementRate}%` },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-lg border border-primary/30 p-4"
          >
            <p className="text-xs text-text-muted">{item.label}</p>
            <p className="text-2xl font-bold text-primary">{item.value}</p>
          </div>
        ))}
      </section>

      <section className="rounded-lg border border-primary/30 p-4">
        <h2 className="mb-4 text-xl font-semibold">
          Creștere audiență (ultimele 14 zile)
        </h2>
        <div className="grid gap-4 md:grid-cols-3">
          {[
            { title: "Urmăritori noi", key: "followers" as const, max: maxFollowers },
            { title: "Vizualizări profil", key: "profileViews" as const, max: maxProfileViews },
            { title: "Vizualizări postări", key: "postViews" as const, max: maxPostViews },
          ].map((metric) => (
            <div key={metric.key}>
              <h3 className="mb-2 text-sm font-semibold">{metric.title}</h3>
              <div className="flex h-32 items-end gap-1">
                {data.growth.map((day, index) => (
                  <div
                    key={day.date}
                    title={`${day.date}: ${day[metric.key]}`}
                    className="flex-1 origin-bottom animate-bar-grow rounded-t bg-primary/70 transition-colors hover:bg-primary"
                    style={{
                      height: `${Math.max(4, (day[metric.key] / metric.max) * 100)}%`,
                      animationDelay: `${index * 25}ms`,
                    }}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="mt-2 flex justify-between text-[10px] text-text-muted">
          <span>{data.growth[0]?.date ?? ""}</span>
          <span>{data.growth[data.growth.length - 1]?.date ?? ""}</span>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">Postările mele</h2>
        <p className="text-sm text-text-muted">
          {data.totals.draftPosts} ciorne · {data.totals.scheduledPosts}{" "}
          programate
        </p>
        {data.posts.length === 0 ? (
          <p className="text-text-muted">Nu ai postări încă.</p>
        ) : (
          data.posts.map((post) => (
            <div
              key={post.id}
              className="flex flex-col gap-3 rounded-lg border border-primary/30 p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex flex-wrap items-center gap-2 text-xs">
                    <span className="rounded-full bg-primary/15 px-2 py-0.5 font-semibold text-primary">
                      {STATUS_LABEL[post.status]}
                    </span>
                    {post.pinned && (
                      <span className="rounded-full bg-primary/15 px-2 py-0.5 font-semibold text-primary">
                        Fixat
                      </span>
                    )}
                    {post.scheduledAt && post.status === "scheduled" && (
                      <span className="text-text-muted">
                        pentru {new Date(post.scheduledAt).toLocaleString("ro-RO")}
                      </span>
                    )}
                  </div>
                  <Link
                    href={`/post/${post.id}`}
                    className="line-clamp-2 hover:underline"
                  >
                    {post.content}
                  </Link>
                </div>
              </div>
              <div className="grid grid-cols-4 gap-2 text-center text-xs">
                <div>
                  <p className="text-lg font-bold">{post.views}</p>
                  <p className="text-text-muted">Vizualizări</p>
                </div>
                <div>
                  <p className="text-lg font-bold">{post.likes}</p>
                  <p className="text-text-muted">Aprecieri</p>
                </div>
                <div>
                  <p className="text-lg font-bold">{post.comments}</p>
                  <p className="text-text-muted">Comentarii</p>
                </div>
                <div>
                  <p className="text-lg font-bold">{post.bookmarks}</p>
                  <p className="text-text-muted">Salvări</p>
                </div>
              </div>
              <div className="flex flex-wrap justify-end gap-2">
                {post.status !== "published" && (
                  <IconButton
                    label="Publică acum"
                    variant="primary"
                    size="sm"
                    disabled={pendingId === post.id}
                    onClick={() => void handlePublish(post.id)}
                  >
                    <Send />
                  </IconButton>
                )}
                <IconButton
                  label={post.pinned ? "Anulează fixarea" : "Fixează"}
                  variant="outline"
                  size="sm"
                  disabled={pendingId === post.id}
                  onClick={() => void handlePin(post)}
                >
                  {post.pinned ? <PinOff /> : <Pin />}
                </IconButton>
                <IconButton
                  label="Șterge"
                  variant="destructive"
                  size="sm"
                  disabled={pendingId === post.id}
                  onClick={() => void handleDelete(post.id)}
                >
                  <Trash2 />
                </IconButton>
              </div>
            </div>
          ))
        )}
      </section>
    </main>
  );
}
