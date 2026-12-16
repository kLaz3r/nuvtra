"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Application route error:", error.message);
  }, [error]);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-4 text-center text-text">
      <h1 className="text-2xl font-semibold">Ceva nu a funcționat.</h1>
      <p className="max-w-md text-text-muted">
        A apărut o eroare neașteptată. Poți încerca din nou sau te poți
        întoarce la feed.
      </p>
      <div className="flex gap-3">
        <button
          type="button"
          onClick={() => reset()}
          className="rounded-md bg-primary px-4 py-2 font-bold text-background"
        >
          Încearcă din nou
        </button>
        <Link
          href="/feed"
          className="rounded-md border border-primary px-4 py-2 font-semibold text-primary"
        >
          Înapoi la feed
        </Link>
      </div>
    </main>
  );
}
