"use client";

import { cn } from "@/lib/utils";
import type { ChessColor } from "@/types/chess";

interface EvalBarProps {
  cp?: number;
  mate?: number | null;
  orientation: ChessColor;
}

const MAX_PAWNS = 10;

function evalToWhiteShare(cp: number | undefined, mate: number | null | undefined): number {
  if (mate != null) {
    return mate > 0 ? 1 : 0;
  }
  if (cp == null) return 0.5;
  const pawns = Math.max(-MAX_PAWNS, Math.min(MAX_PAWNS, cp / 100));
  return 1 / (1 + Math.exp(-pawns / 2.5));
}

function formatLabel(cp: number | undefined, mate: number | null | undefined): string {
  if (mate != null) {
    return `M${Math.abs(mate)}`;
  }
  if (cp == null) return "0.0";
  const pawns = cp / 100;
  return (pawns >= 0 ? "+" : "") + pawns.toFixed(1);
}

export default function EvalBar({ cp, mate, orientation }: EvalBarProps) {
  const whiteShare = evalToWhiteShare(cp, mate);
  const whitePct = Math.round(whiteShare * 100);
  const blackPct = 100 - whitePct;

  const label = formatLabel(cp, mate);
  const advWhite = mate != null ? mate > 0 : (cp ?? 0) >= 0;

  const flipped = orientation === "b";

  return (
    <div className="flex h-full w-6 flex-col overflow-hidden rounded-md border border-white/10 bg-neutral-900 sm:w-7">
      <div
        className={cn("relative w-full", flipped ? "order-2" : "order-1")}
        style={{
          height: `${flipped ? whitePct : blackPct}%`,
          background: flipped ? "#f5f5f5" : "#1a1a1a",
        }}
      >
        {!advWhite && (
          <span className="absolute left-1/2 top-1 -translate-x-1/2 text-[10px] font-bold text-white/90">
            {label}
          </span>
        )}
      </div>
      <div
        className={cn("relative w-full", flipped ? "order-1" : "order-2")}
        style={{
          height: `${flipped ? blackPct : whitePct}%`,
          background: flipped ? "#1a1a1a" : "#f5f5f5",
        }}
      >
        {advWhite && (
          <span className="absolute bottom-1 left-1/2 -translate-x-1/2 text-[10px] font-bold text-neutral-900">
            {label}
          </span>
        )}
      </div>
    </div>
  );
}
