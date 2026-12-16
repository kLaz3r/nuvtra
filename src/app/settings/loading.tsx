import { Skeleton } from "~/components/ui/skeleton";

export default function SettingsLoading() {
  return (
    <main className="flex flex-col items-center gap-6 px-4 pt-12 text-text">
      <div className="flex items-center gap-4">
        <Skeleton className="h-28 w-28 rounded-full md:h-48 md:w-48" />
        <div className="flex flex-col gap-2">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="h-5 w-28" />
        </div>
      </div>
      <Skeleton className="h-12 w-full max-w-96" />
      <Skeleton className="h-12 w-full max-w-96" />
      <Skeleton className="h-32 w-full max-w-96" />
      <Skeleton className="h-12 w-full max-w-96" />
    </main>
  );
}
