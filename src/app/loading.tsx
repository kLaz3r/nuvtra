import { Skeleton } from "~/components/ui/skeleton";

export default function Loading() {
  return (
    <main className="flex min-h-screen flex-col items-center gap-4 bg-background px-2 py-10 text-text">
      <Skeleton className="h-8 w-40" />
      <div className="flex w-full max-w-[650px] flex-col gap-4">
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    </main>
  );
}
