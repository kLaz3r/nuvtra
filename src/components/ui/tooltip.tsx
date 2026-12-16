import * as React from "react";

import { cn } from "~/lib/utils";

export function Tooltip({
  label,
  children,
  side = "bottom",
  align = "center",
  className,
}: {
  label: string;
  children: React.ReactNode;
  side?: "top" | "bottom" | "left";
  align?: "start" | "center" | "end";
  className?: string;
}) {
  return (
    <span className={cn("group relative inline-flex", className)}>
      {children}
      <span
        role="tooltip"
        className={cn(
          "pointer-events-none absolute z-50 whitespace-nowrap rounded-md border border-primary/30 bg-background px-2 py-1 text-xs font-medium text-text opacity-0 shadow-md transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100",
          side === "bottom" && "top-full mt-2",
          side === "top" && "bottom-full mb-2",
          side === "left" && "right-full top-1/2 mr-2 -translate-y-1/2",
          align === "center" && side !== "left" && "left-1/2 -translate-x-1/2",
          align === "end" && side !== "left" && "right-0",
          align === "start" && side !== "left" && "left-0",
        )}
      >
        {label}
      </span>
    </span>
  );
}
