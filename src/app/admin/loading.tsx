import { Skeleton } from "~/components/ui/skeleton";

export default function AdminLoading() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-[1100px] flex-col gap-6 bg-background px-4 py-6 text-text">
      <Skeleton className="h-9 w-60" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <Skeleton key={i} className="h-20 w-full" />
        ))}
      </div>
      <Skeleton className="h-40 w-full" />
      <Skeleton className="h-40 w-full" />
      <Skeleton className="h-28 w-full" />
    </main>
  );
}
