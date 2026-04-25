import AppShell from "@/components/AppShell";
import { Skeleton } from "@/components/Skeleton";

export default function NewRoomLoading() {
  return (
    <AppShell>
      <div className="mx-auto max-w-2xl px-3 py-6 sm:px-4">
        <Skeleton className="h-8 w-44" />
        <Skeleton className="mt-2 h-3 w-72" />
        <div className="mt-6 space-y-6 rounded-xl border border-white/10 bg-white/5 p-4 sm:p-6">
          <div>
            <Skeleton className="h-3 w-32" />
            <div className="mt-2 grid grid-cols-3 gap-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-16 w-full rounded-md" />
              ))}
            </div>
          </div>
          <div>
            <Skeleton className="h-3 w-24" />
            <div className="mt-2 grid grid-cols-2 gap-2">
              {Array.from({ length: 2 }).map((_, i) => (
                <Skeleton key={i} className="h-16 w-full rounded-md" />
              ))}
            </div>
          </div>
          <div>
            <Skeleton className="h-3 w-20" />
            <div className="mt-2 grid grid-cols-3 gap-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-20 w-full rounded-md" />
              ))}
            </div>
          </div>
          <Skeleton className="h-12 w-full rounded-md" />
        </div>
      </div>
    </AppShell>
  );
}
