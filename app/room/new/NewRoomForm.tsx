"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { TIME_CONTROLS, type TimeControlId, type PlayerColorChoice } from "@/types/chess";
import { cn } from "@/lib/utils";

export default function NewRoomForm({ userId }: { userId: string }) {
  const router = useRouter();
  const supabase = createClient();

  const [timeControl, setTimeControl] = useState<TimeControlId>("blitz");
  const [hostColor, setHostColor] = useState<PlayerColorChoice>("white");
  const [isRated, setIsRated] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Synchronous guard against rapid double-clicks. setState wouldn't update
  // `creating` before a second click in the same tick, so we'd otherwise
  // submit twice and orphan the first room.
  const inFlightRef = useRef(false);

  const handleCreate = async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setError(null);
    setCreating(true);
    try {
      const tc = TIME_CONTROLS.find((t) => t.id === timeControl)!;
      const { data, error: insertError } = await supabase
        .from("rooms")
        .insert({
          host_id: userId,
          host_color: hostColor,
          time_control: timeControl,
          is_rated: isRated,
          white_time_ms: tc.initialMs,
          black_time_ms: tc.initialMs,
          increment_ms: tc.incrementMs,
        })
        .select("id")
        .single();
      if (insertError || !data) {
        // Surface full error to DevTools so failures aren't silent.
        console.error("[room/new] insert failed:", insertError);
        setError(insertError?.message ?? "Не удалось создать комнату");
        // Re-enable the button so the user can retry.
        inFlightRef.current = false;
        setCreating(false);
        return;
      }
      // Don't reset `creating`/`inFlightRef` on success — keep the button
      // disabled until the page navigates away. Otherwise a second click
      // before navigation completes can spawn a duplicate room.
      router.push(`/room/${data.id}`);
    } catch (e) {
      console.error("[room/new] unexpected error:", e);
      setError(e instanceof Error ? e.message : "Не удалось создать комнату");
      inFlightRef.current = false;
      setCreating(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-3 py-6 sm:px-4">
      <h1 className="text-2xl font-bold">Создать комнату</h1>
      <p className="mt-1 text-sm text-white/60">
        Настройте партию и отправьте ссылку другу.
      </p>

      <div className="mt-6 space-y-6 rounded-xl border border-white/10 bg-white/5 p-4 sm:p-6">
        <section>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-white/60">
            Контроль времени
          </h3>
          <div className="grid grid-cols-3 gap-2">
            {TIME_CONTROLS.map((t) => (
              <button
                key={t.id}
                onClick={() => setTimeControl(t.id)}
                className={cn(
                  "rounded-md border px-3 py-3 text-left transition-all",
                  timeControl === t.id
                    ? "border-emerald-400/70 bg-emerald-500/15 text-white"
                    : "border-white/10 bg-white/5 text-white/70 hover:bg-white/10"
                )}
              >
                <div className="font-semibold">{t.label}</div>
                <div className="text-xs text-white/60">{t.description}</div>
              </button>
            ))}
          </div>
        </section>

        <section>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-white/60">
            Тип партии
          </h3>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => setIsRated(true)}
              className={cn(
                "rounded-md border px-3 py-3 text-left transition-all",
                isRated
                  ? "border-emerald-400/70 bg-emerald-500/15"
                  : "border-white/10 bg-white/5 text-white/70 hover:bg-white/10"
              )}
            >
              <div className="font-semibold">Рейтинговая</div>
              <div className="text-xs text-white/60">ELO пересчитается</div>
            </button>
            <button
              onClick={() => setIsRated(false)}
              className={cn(
                "rounded-md border px-3 py-3 text-left transition-all",
                !isRated
                  ? "border-emerald-400/70 bg-emerald-500/15"
                  : "border-white/10 bg-white/5 text-white/70 hover:bg-white/10"
              )}
            >
              <div className="font-semibold">Дружеская</div>
              <div className="text-xs text-white/60">Без изменения рейтинга</div>
            </button>
          </div>
        </section>

        <section>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-white/60">
            Ваш цвет
          </h3>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: "white", label: "Белые", icon: "♔" },
                { id: "random", label: "Случайно", icon: "⚄" },
                { id: "black", label: "Чёрные", icon: "♚" },
              ] as const
            ).map((c) => (
              <button
                key={c.id}
                onClick={() => setHostColor(c.id)}
                className={cn(
                  "rounded-md border px-3 py-4 text-center transition-all",
                  hostColor === c.id
                    ? "border-emerald-400/70 bg-emerald-500/15 text-white"
                    : "border-white/10 bg-white/5 text-white/70 hover:bg-white/10"
                )}
              >
                <div className="text-3xl">{c.icon}</div>
                <div className="mt-1 text-sm font-semibold">{c.label}</div>
              </button>
            ))}
          </div>
        </section>

        {error && (
          <div className="rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-300">
            {error}
          </div>
        )}

        <button
          onClick={handleCreate}
          disabled={creating}
          className="w-full rounded-md bg-emerald-500 px-4 py-3 font-semibold text-white transition-colors hover:bg-emerald-600 disabled:opacity-50"
        >
          {creating ? "Создаём комнату…" : "Создать комнату"}
        </button>
      </div>
    </div>
  );
}
