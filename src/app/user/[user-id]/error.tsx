"use client";

import { ArrowLeft, RotateCcw } from "lucide-react";
import { IconButton, IconLink } from "~/components/ui/icon-button";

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
        <IconButton
          label="Reîncearcă"
          variant="primary"
          size="md"
          onClick={() => reset()}
        >
          <RotateCcw />
        </IconButton>
        <IconLink
          href="/feed"
          label="Feed"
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
