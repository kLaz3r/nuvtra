import { Skeleton } from "~/components/ui/skeleton";

export default function PostLoading() {
  return (
    <main className="flex min-h-screen flex-col items-center gap-4 bg-background px-2 py-6 text-text">
      <div className="flex w-full max-w-[650px] flex-col gap-4">
        <div className="rounded-lg border border-primary/20 p-6">
          <div className="mb-4 flex items-center gap-3">
            <Skeleton className="h-10 w-10 rounded-full" />
            <Skeleton className="h-4 w-32" />
          </div>
          <Skeleton className="mb-2 h-4 w-full" />
          <Skeleton className="mb-4 h-4 w-2/3" />
          <Skeleton className="h-64 w-full" />
        </div>
        <Skeleton className="h-40 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    </main>
  );
}
