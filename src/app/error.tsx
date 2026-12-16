"use client";

import { ArrowLeft, RotateCcw } from "lucide-react";
import { useEffect } from "react";
import { IconButton, IconLink } from "~/components/ui/icon-button";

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
        <IconButton
          label="Încearcă din nou"
          variant="primary"
          size="md"
          onClick={() => reset()}
        >
          <RotateCcw />
        </IconButton>
        <IconLink
          href="/feed"
          label="Înapoi la feed"
          variant="outline"
          size="md"
          tooltipSide="left"
        >
          <ArrowLeft />
        </IconLink>
      </div>
    </main>
  );
}
