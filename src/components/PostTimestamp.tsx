"use client";

import { cn } from "~/lib/utils";

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

export function PostTimestamp({
  createdAt,
  className,
}: {
  createdAt: Date | string;
  className?: string;
}) {
  const date = new Date(createdAt);
  const diffMs = Date.now() - date.getTime();
  const hours = Math.floor(diffMs / HOUR_MS);

  let label: string;
  if (diffMs < 0) {
    label = "Chiar acum";
  } else if (diffMs < HOUR_MS) {
    label = "Acum câteva minute";
  } else if (diffMs < DAY_MS) {
    label = `Acum ${hours} ${hours === 1 ? "oră" : "ore"}`;
  } else {
    label = date.toLocaleDateString("ro-RO", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }

  return (
    <time
      dateTime={date.toISOString()}
      suppressHydrationWarning
      className={cn("text-xs font-normal text-text-muted", className)}
    >
      {label}
    </time>
  );
}
