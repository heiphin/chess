import AppShell from "@/components/AppShell";
import { Skeleton } from "@/components/Skeleton";

export default function ProfileLoading() {
  return (
    <AppShell>
      <div className="mx-auto max-w-5xl px-3 py-6 sm:px-4">
        <section className="rounded-xl border border-white/10 bg-white/5 p-4 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-6">
            <Skeleton className="h-20 w-20 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-8 w-48" />
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-3 w-32" />
            </div>
            <div className="space-y-2">
              <Skeleton className="h-9 w-32" />
              <Skeleton className="h-9 w-40" />
            </div>
          </div>
        </section>

        <section className="mt-6 grid gap-3 sm:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="rounded-lg border border-white/10 bg-white/[0.02] p-4">
              <Skeleton className="h-3 w-16" />
              <Skeleton className="mt-2 h-8 w-20" />
              <Skeleton className="mt-2 h-3 w-24" />
            </div>
          ))}
        </section>

        <section className="mt-6">
          <Skeleton className="mb-3 h-5 w-40" />
          <div className="overflow-hidden rounded-lg border border-white/10 bg-white/[0.02]">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="flex items-center gap-3 border-b border-white/5 px-3 py-3 last:border-0"
              >
                <Skeleton className="h-3 w-32" />
                <Skeleton className="ml-auto h-3 w-12" />
                <Skeleton className="h-3 w-16" />
              </div>
            ))}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
