import AppShell from "@/components/AppShell";
import { Skeleton } from "@/components/Skeleton";

export default function PuzzlesLoading() {
  return (
    <AppShell>
      <div className="mx-auto max-w-6xl px-3 py-6 sm:px-4">
        {/* Header */}
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <Skeleton className="h-8 w-32" />
            <Skeleton className="mt-2 h-3 w-72" />
          </div>
          <Skeleton className="h-9 w-56 rounded-md" />
        </div>

        {/* Tabs */}
        <div className="mt-4 flex gap-1 border-b border-white/10">
          <Skeleton className="h-9 w-28 rounded-none" />
          <Skeleton className="h-9 w-28 rounded-none" />
        </div>

        {/* Stats */}
        <div className="mt-4 grid grid-cols-3 gap-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="rounded-lg border border-white/10 bg-white/[0.02] p-3"
            >
              <Skeleton className="h-3 w-20" />
              <Skeleton className="mt-2 h-7 w-16" />
            </div>
          ))}
        </div>

        {/* Main */}
        <div className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-6">
          <div className="mx-auto w-full max-w-[640px]">
            <div className="aspect-square w-full">
              <Skeleton className="h-full w-full rounded-lg" />
            </div>
          </div>
          <div className="flex flex-col gap-3">
            <Skeleton className="h-32 w-full rounded-lg" />
            <Skeleton className="h-10 w-full rounded-md" />
          </div>
        </div>
      </div>
    </AppShell>
  );
}
