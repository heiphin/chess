"use client";

import { cn } from "@/lib/utils";

interface ClockProps {
  ms: number;
  active: boolean;
  label: string;
  isLow?: boolean;
}

function formatTime(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  if (ms < 10_000) {
    const tenths = Math.floor((Math.max(0, ms) % 1000) / 100);
    return `${m}:${s.toString().padStart(2, "0")}.${tenths}`;
  }
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export default function Clock({ ms, active, label, isLow }: ClockProps) {
  const low = isLow ?? ms < 30_000;
  return (
    <div
      className={cn(
        "flex items-center justify-between rounded-lg border px-4 py-2 transition-all",
        active
          ? "border-emerald-400/60 bg-emerald-500/10 shadow-[0_0_20px_rgba(16,185,129,0.25)]"
          : "border-white/10 bg-white/5",
        low && active ? "border-red-400/70 bg-red-500/15 shadow-[0_0_20px_rgba(239,68,68,0.35)]" : ""
      )}
    >
      <span className="text-xs uppercase tracking-wider text-white/60">{label}</span>
      <span
        className={cn(
          "font-mono text-3xl font-semibold tabular-nums",
          active ? "text-white" : "text-white/70",
          low && active ? "text-red-300" : ""
        )}
      >
        {formatTime(ms)}
      </span>
    </div>
  );
}
