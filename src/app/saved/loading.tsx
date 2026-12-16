import { Skeleton } from "~/components/ui/skeleton";

export default function SavedLoading() {
  return (
    <main className="flex min-h-screen flex-col items-center gap-4 bg-background px-2 py-6 text-text">
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-28 w-full max-w-[650px]" />
      <Skeleton className="h-32 w-full max-w-[650px]" />
      <Skeleton className="h-32 w-full max-w-[650px]" />
    </main>
  );
}
