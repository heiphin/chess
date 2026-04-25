"use client";

import Link from "next/link";
import Modal from "./Modal";
import type { ChessColor, GameResult } from "@/types/chess";

interface GameResultModalProps {
  open: boolean;
  onClose: () => void;
  result: GameResult | null;
  playerColor: ChessColor;
  ratingChange?: number | null;
  onPlayAgain: () => void;
  /** When set, the "Анализ партии" button links to /analysis/[gameId]. */
  gameId?: string | null;
  /** Fallback when gameId is unavailable (e.g., guest play). */
  onAnalyze?: () => void;
  playAgainLabel?: string;
}

const REASON_LABELS: Record<GameResult["reason"], string> = {
  checkmate: "Мат",
  stalemate: "Пат",
  draw: "Ничья по правилам",
  timeout: "Время вышло",
  resign: "Сдача",
  "agreed-draw": "Ничья по соглашению",
  insufficient: "Недостаточно материала",
};

export default function GameResultModal({
  open,
  onClose,
  result,
  playerColor,
  ratingChange,
  onPlayAgain,
  onAnalyze,
  gameId,
  playAgainLabel = "Играть снова",
}: GameResultModalProps) {
  if (!result) return null;

  let title = "";
  let subtitle = "";
  let emoji = "";

  if (result.winner === "draw") {
    title = "Ничья";
    emoji = "🤝";
    subtitle = REASON_LABELS[result.reason];
  } else if (result.winner === playerColor) {
    title = "Победа!";
    emoji = "🏆";
    subtitle = REASON_LABELS[result.reason];
  } else {
    title = "Поражение";
    emoji = "💀";
    subtitle = REASON_LABELS[result.reason];
  }

  return (
    <Modal open={open} onClose={onClose} className="max-w-md">
      <div className="flex flex-col items-center gap-3 py-2 text-center">
        <div className="text-6xl">{emoji}</div>
        <div className="text-3xl font-bold">{title}</div>
        <div className="text-sm text-white/60">{subtitle}</div>
        {typeof ratingChange === "number" && ratingChange !== 0 && (
          <div
            className={
              "mt-1 inline-flex items-center gap-1 rounded-full px-3 py-1 text-sm font-bold " +
              (ratingChange > 0
                ? "bg-emerald-500/20 text-emerald-300"
                : "bg-red-500/20 text-red-300")
            }
          >
            {ratingChange > 0 ? "+" : ""}
            {ratingChange} рейтинг
          </div>
        )}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2">
        {gameId ? (
          <Link
            href={`/analysis/${gameId}`}
            className="rounded-md border border-white/20 bg-white/5 px-4 py-2 text-center text-sm font-semibold text-white transition-colors hover:bg-white/10"
          >
            Анализ партии
          </Link>
        ) : (
          <button
            onClick={onAnalyze}
            disabled={!onAnalyze}
            className="rounded-md border border-white/20 bg-white/5 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Анализ партии
          </button>
        )}
        <button
          onClick={onPlayAgain}
          className="rounded-md bg-emerald-500 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-600"
        >
          {playAgainLabel}
        </button>
      </div>
    </Modal>
  );
}
