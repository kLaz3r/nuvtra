"use client";

import {
  ArrowLeft,
  Check,
  Eye,
  EyeOff,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  ShieldOff,
  Trash2,
  UserCog,
  X,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { IconButton, IconLink } from "~/components/ui/icon-button";
import { getDisplayName } from "~/lib/user";

type Report = {
  id: string;
  targetType: "POST" | "COMMENT" | "USER";
  targetId: string;
  reason: string;
  details: string | null;
  status: "open" | "reviewed" | "dismissed";
  createdAt: string;
  reporterUsername: string;
  targetPreview: string | null;
  targetModeration: string | null;
};

type AdminUser = {
  id: string;
  name: string;
  username: string;
  email: string;
  verified: boolean;
  role: "user" | "admin";
  isPrivate: boolean;
  createdAt: string;
  deletedAt: string | null;
  postCount: number;
  followerCount: number;
};

type Overview = {
  stats: {
    users: number;
    posts: number;
    comments: number;
    openReports: number;
    totalReports: number;
    blocks: number;
  };
  reports: Report[];
  users: AdminUser[];
  db: {
    totalQueries: number;
    byOperation: Record<string, number>;
    recentQueries: { query: string; paramCount: number; at: string }[];
  };
};

export default function AdminPage() {
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/overview");
    if (res.status === 403) {
      setError("Acces interzis. Doar administratorii pot vedea acest panou.");
      return;
    }
    if (!res.ok) {
      setError("Nu s-au putut încărca datele de administrare.");
      return;
    }
    setError(null);
    setData((await res.json()) as Overview);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const post = useCallback(
    async (key: string, url: string, body: unknown) => {
      setPending(key);
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        if (!res.ok) {
          const payload = (await res.json().catch(() => ({}))) as {
            error?: string;
          };
          setError(payload.error ?? "Acțiunea a eșuat.");
          return;
        }
        await load();
      } finally {
        setPending(null);
      }
    },
    [load],
  );

  if (!data) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background text-text">
        {error ? <p className="text-error">{error}</p> : <span className="loader"></span>}
      </main>
    );
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[1100px] flex-col gap-6 bg-background px-4 py-6 text-text">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold">Admin Dashboard</h1>
        <div className="flex gap-2">
          <IconButton
            label="Reîncarcă"
            variant="outline"
            size="md"
            onClick={() => void load()}
          >
            <RefreshCw />
          </IconButton>
          <IconLink
            href="/feed"
            label="Înapoi la feed"
            variant="primary"
            size="md"
            tooltipSide="left"
          >
            <ArrowLeft />
          </IconLink>
        </div>
      </div>
      {error && <p className="text-sm text-error">{error}</p>}

      <section className="grid grid-cols-2 gap-3 md:grid-cols-6">
        {[
          { label: "Utilizatori", value: data.stats.users },
          { label: "Postări", value: data.stats.posts },
          { label: "Comentarii", value: data.stats.comments },
          { label: "Raportări deschise", value: data.stats.openReports },
          { label: "Total raportări", value: data.stats.totalReports },
          { label: "Blocări", value: data.stats.blocks },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-lg border border-primary/30 p-3"
          >
            <p className="text-xs text-text-muted">{item.label}</p>
            <p className="text-2xl font-bold text-primary">{item.value}</p>
          </div>
        ))}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">Raportări</h2>
        {data.reports.length === 0 ? (
          <p className="text-text-muted">Nu există raportări.</p>
        ) : (
          data.reports.map((report) => (
            <div
              key={report.id}
              className="flex flex-col gap-3 rounded-lg border border-primary/30 p-4"
            >
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span
                  className={`rounded-full px-2 py-0.5 font-semibold ${
                    report.status === "open"
                      ? "bg-red-500/15 text-red-400"
                      : "bg-primary/15 text-primary"
                  }`}
                >
                  {report.status}
                </span>
                <span className="rounded-full border border-primary/30 px-2 py-0.5">
                  {report.targetType}
                </span>
                <span className="text-text-muted">
                  raportat de @{report.reporterUsername} ·{" "}
                  {new Date(report.createdAt).toLocaleString("ro-RO")}
                </span>
                {report.targetModeration && (
                  <span className="rounded-full bg-primary/10 px-2 py-0.5 text-text-muted">
                    conținut: {report.targetModeration}
                  </span>
                )}
              </div>
              <div>
                <p className="font-semibold">Motiv: {report.reason}</p>
                {report.details && (
                  <p className="text-sm text-text-muted">{report.details}</p>
                )}
                <p className="mt-1 text-sm">
                  Țintă: <span className="text-text-muted">{report.targetPreview ?? "(indisponibil)"}</span>
                </p>
              </div>
              <div className="flex flex-wrap justify-end gap-2 text-xs">
                {report.targetType !== "USER" && (
                  <>
                    {report.targetModeration !== "hidden" && (
                      <IconButton
                        label="Ascunde conținutul"
                        variant="destructive"
                        size="sm"
                        disabled={pending === report.id}
                        onClick={() =>
                          void post(report.id, "/api/admin/moderate", {
                            targetType: report.targetType,
                            targetId: report.targetId,
                            moderationStatus: "hidden",
                          })
                        }
                      >
                        <EyeOff />
                      </IconButton>
                    )}
                    {report.targetModeration === "hidden" && (
                      <IconButton
                        label="Restaurează"
                        variant="outline"
                        size="sm"
                        disabled={pending === report.id}
                        onClick={() =>
                          void post(report.id, "/api/admin/moderate", {
                            targetType: report.targetType,
                            targetId: report.targetId,
                            moderationStatus: "visible",
                          })
                        }
                      >
                        <Eye />
                      </IconButton>
                    )}
                  </>
                )}
                <IconButton
                  label="Marchează revizuit"
                  variant="primary"
                  size="sm"
                  disabled={pending === report.id}
                  onClick={() =>
                    void post(report.id, "/api/admin/reports/update", {
                      reportId: report.id,
                      status: "reviewed",
                    })
                  }
                >
                  <Check />
                </IconButton>
                <IconButton
                  label="Respinge"
                  variant="ghost"
                  size="sm"
                  disabled={pending === report.id}
                  onClick={() =>
                    void post(report.id, "/api/admin/reports/update", {
                      reportId: report.id,
                      status: "dismissed",
                    })
                  }
                >
                  <X />
                </IconButton>
              </div>
            </div>
          ))
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-xl font-semibold">Utilizatori</h2>
        {data.users.map((user) => (
          <div
            key={user.id}
            className={`flex flex-col gap-3 rounded-lg border p-4 ${
              user.deletedAt
                ? "border-red-500/30 opacity-70"
                : "border-primary/30"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/user/${user.id}`}
                    className="font-semibold hover:underline"
                  >
                    {getDisplayName(user.name, user.username)}
                  </Link>
                  <span className="text-xs text-text-muted">
                    @{user.username}
                  </span>
                  <span className="text-xs text-text-muted">{user.email}</span>
                  {user.verified && (
                    <span className="rounded-full bg-primary/15 px-2 py-0.5 text-xs font-semibold text-primary">
                      Verificat
                    </span>
                  )}
                  {user.role === "admin" && (
                    <span className="rounded-full bg-purple-500/20 px-2 py-0.5 text-xs font-semibold text-purple-300">
                      Admin
                    </span>
                  )}
                  {user.isPrivate && (
                    <span className="rounded-full border border-primary/30 px-2 py-0.5 text-xs">
                      Privat
                    </span>
                  )}
                  {user.deletedAt && (
                    <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-xs text-red-400">
                      Șters
                    </span>
                  )}
                </div>
                <p className="text-xs text-text-muted">
                  {user.postCount} postări · {user.followerCount} urmăritori ·
                  membru din{" "}
                  {new Date(user.createdAt).toLocaleDateString("ro-RO")}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <IconButton
                  label={user.verified ? "Scoate verificarea" : "Verifică"}
                  variant="outline"
                  size="sm"
                  disabled={pending === user.id}
                  onClick={() =>
                    void post(user.id, "/api/admin/users/update", {
                      userId: user.id,
                      verified: !user.verified,
                    })
                  }
                >
                  {user.verified ? <ShieldOff /> : <ShieldCheck />}
                </IconButton>
                <IconButton
                  label={user.role === "admin" ? "Scoate admin" : "Fă admin"}
                  variant="outline"
                  size="sm"
                  disabled={pending === user.id}
                  onClick={() =>
                    void post(user.id, "/api/admin/users/update", {
                      userId: user.id,
                      role: user.role === "admin" ? "user" : "admin",
                    })
                  }
                >
                  <UserCog />
                </IconButton>
                {user.deletedAt ? (
                  <IconButton
                    label="Restaurează contul"
                    variant="primary"
                    size="sm"
                    disabled={pending === user.id}
                    onClick={() =>
                      void post(user.id, "/api/admin/users/update", {
                        userId: user.id,
                        restore: true,
                      })
                    }
                  >
                    <RotateCcw />
                  </IconButton>
                ) : (
                  <IconButton
                    label="Șterge contul"
                    variant="destructive"
                    size="sm"
                    disabled={pending === user.id}
                    onClick={() => {
                      if (window.confirm(`Ștergi contul @${user.username}?`)) {
                        void post(user.id, "/api/admin/users/update", {
                          userId: user.id,
                          delete: true,
                        });
                      }
                    }}
                  >
                    <Trash2 />
                  </IconButton>
                )}
              </div>
            </div>
          </div>
        ))}
      </section>
    </main>
  );
}
