"use client";

import Link from "next/link";

export default function ProfileError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-4 text-center text-text">
      <h1 className="text-2xl font-semibold">
        Profilul nu a putut fi încărcat.
      </h1>
      <p className="text-sm text-text-muted">{error.message}</p>
      <div className="flex gap-3">
        <button
          type="button"
          onClick={() => reset()}
          className="rounded-md bg-primary px-4 py-2 font-bold text-background"
        >
          Reîncearcă
        </button>
        <Link
          href="/feed"
          className="rounded-md border border-primary px-4 py-2 font-semibold text-primary"
        >
          Feed
        </Link>
      </div>
    </main>
  );
}
