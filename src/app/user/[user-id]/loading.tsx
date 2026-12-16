import { Skeleton } from "~/components/ui/skeleton";

export default function ProfileLoading() {
  return (
    <main className="flex min-h-screen flex-col items-center gap-6 bg-background p-4 text-text">
      <div className="mt-6 flex items-center gap-4">
        <Skeleton className="h-28 w-28 rounded-full md:h-48 md:w-48" />
        <div className="flex flex-col gap-2">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-4 w-48" />
        </div>
      </div>
      <Skeleton className="h-32 w-full max-w-96" />
      {[0, 1].map((i) => (
        <div key={i} className="w-full max-w-[650px] rounded-lg border border-primary/20 p-6">
          <Skeleton className="mb-3 h-4 w-full" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      ))}
    </main>
  );
}
