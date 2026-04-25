import AppShell from "@/components/AppShell";
import { Skeleton } from "@/components/Skeleton";

export default function DashboardLoading() {
  return (
    <AppShell>
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        {/* Hero */}
        <div className="flex items-center gap-4">
          <Skeleton className="h-14 w-14 rounded-full" />
          <div className="space-y-2">
            <Skeleton className="h-8 w-48" />
            <Skeleton className="h-3 w-24" />
          </div>
        </div>

        {/* Stat tiles */}
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="rounded-xl border border-white/10 bg-white/[0.02] p-4"
            >
              <Skeleton className="h-3 w-16" />
              <Skeleton className="mt-3 h-7 w-20" />
            </div>
          ))}
        </div>

        {/* Action cards */}
        <div className="mt-8 grid gap-4 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="overflow-hidden rounded-xl border border-white/10 bg-white/[0.02]"
            >
              <Skeleton className="h-32 w-full rounded-none" />
              <div className="space-y-2 p-4">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-full" />
                <Skeleton className="mt-2 h-9 w-full" />
              </div>
            </div>
          ))}
        </div>

        {/* Ratings + recent split */}
        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          <section>
            <Skeleton className="h-5 w-24" />
            <div className="mt-3 grid grid-cols-3 gap-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div
                  key={i}
                  className="rounded-lg border border-white/10 bg-white/[0.02] p-3 text-center"
                >
                  <Skeleton className="mx-auto h-3 w-12" />
                  <Skeleton className="mx-auto mt-2 h-7 w-16" />
                  <Skeleton className="mx-auto mt-2 h-3 w-10" />
                </div>
              ))}
            </div>
          </section>

          <section>
            <Skeleton className="h-5 w-40" />
            <div className="mt-3 overflow-hidden rounded-lg border border-white/10 bg-white/[0.02]">
              <ul className="divide-y divide-white/5">
                {Array.from({ length: 5 }).map((_, i) => (
                  <li key={i} className="flex items-center gap-3 px-3 py-2.5">
                    <Skeleton className="h-7 w-7" />
                    <div className="flex-1 space-y-1.5">
                      <Skeleton className="h-3 w-32" />
                      <Skeleton className="h-2.5 w-20" />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </div>
      </div>
    </AppShell>
  );
}
