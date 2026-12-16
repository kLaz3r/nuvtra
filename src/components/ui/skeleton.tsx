import { cn } from "~/lib/utils";

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "animate-shimmer rounded-md bg-gradient-to-r from-primary/10 via-primary/20 to-primary/10 bg-[length:200%_100%]",
        className,
      )}
    />
  );
}
