import { Skeleton } from "~/components/ui/skeleton";

export default function FeedLoading() {
  return (
    <main className="flex min-h-screen flex-col items-center gap-4 bg-background px-2 py-6 text-text">
      <div className="flex w-full max-w-[1100px] flex-col items-center gap-6 lg:flex-row lg:items-start">
        <div className="flex w-full max-w-[650px] flex-col items-center gap-4">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-48 w-full" />
          <Skeleton className="h-10 w-full" />
          {[0, 1, 2].map((i) => (
            <div key={i} className="w-full rounded-lg border border-primary/20 p-6">
              <div className="mb-4 flex items-center gap-3">
                <Skeleton className="h-10 w-10 rounded-full" />
                <Skeleton className="h-4 w-32" />
              </div>
              <Skeleton className="mb-2 h-4 w-full" />
              <Skeleton className="h-4 w-3/4" />
            </div>
          ))}
        </div>
        <div className="w-full max-w-[300px]">
          <Skeleton className="h-56 w-full" />
        </div>
      </div>
    </main>
  );
}
