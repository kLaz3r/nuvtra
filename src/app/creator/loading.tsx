import { Skeleton } from "~/components/ui/skeleton";

export default function CreatorLoading() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[1000px] flex-col gap-6 bg-background px-4 py-6 text-text">
      <Skeleton className="h-9 w-56" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-24 w-full" />
        ))}
      </div>
      <Skeleton className="h-56 w-full" />
      <Skeleton className="h-40 w-full" />
    </main>
  );
}
