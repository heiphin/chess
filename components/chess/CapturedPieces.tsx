"use client";

interface CapturedPiecesProps {
  pieces: string[];
  /** "w" = pieces displayed are white; "b" = black */
  color: "w" | "b";
}

const SYMBOLS_WHITE: Record<string, string> = {
  p: "♙",
  n: "♘",
  b: "♗",
  r: "♖",
  q: "♕",
};
const SYMBOLS_BLACK: Record<string, string> = {
  p: "♟",
  n: "♞",
  b: "♝",
  r: "♜",
  q: "♛",
};
const VALUES: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9 };

export default function CapturedPieces({ pieces, color }: CapturedPiecesProps) {
  const symbols = color === "w" ? SYMBOLS_WHITE : SYMBOLS_BLACK;
  const sorted = [...pieces].sort((a, b) => (VALUES[b] ?? 0) - (VALUES[a] ?? 0));

  if (sorted.length === 0) {
    return <div className="h-6" />;
  }

  return (
    <div className="flex h-6 flex-wrap items-center gap-0.5 text-2xl leading-none text-white/80">
      {sorted.map((p, i) => (
        <span key={i}>{symbols[p]}</span>
      ))}
    </div>
  );
}
