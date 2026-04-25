import AppShell from "@/components/AppShell";
import { Skeleton } from "@/components/Skeleton";

export default function RatingsLoading() {
  return (
    <AppShell>
      <div className="mx-auto max-w-5xl px-3 py-6 sm:px-4">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="mt-2 h-3 w-72" />

        {/* Tabs */}
        <div className="mt-5 flex gap-1 border-b border-white/10">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-9 w-20 rounded-none" />
          ))}
        </div>

        {/* Table */}
        <div className="mt-4 overflow-hidden rounded-lg border border-white/10 bg-white/5">
          <div className="border-b border-white/10 bg-white/5 px-4 py-2">
            <Skeleton className="h-3 w-2/3" />
          </div>
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="flex items-center gap-3 border-t border-white/5 px-3 py-2.5"
            >
              <Skeleton className="h-3 w-4" />
              <Skeleton className="h-7 w-7 rounded-full" />
              <Skeleton className="h-3 w-32" />
              <div className="flex-1" />
              <Skeleton className="h-3 w-12" />
              <Skeleton className="hidden h-6 w-24 lg:block" />
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
