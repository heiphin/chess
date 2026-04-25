"use client";

import { useMemo, useState } from "react";
import { Chessboard } from "react-chessboard";
import type { Square } from "chess.js";
import type { ChessColor } from "@/types/chess";

const LIGHT_SQUARE = "#eeeed2";
const DARK_SQUARE = "#769656";
const HIGHLIGHT_LAST_MOVE = "rgba(255, 255, 0, 0.35)";
const HIGHLIGHT_LEGAL_DOT =
  "radial-gradient(circle, rgba(0,0,0,0.35) 22%, transparent 24%)";
const HIGHLIGHT_LEGAL_CAPTURE =
  "radial-gradient(circle, transparent 55%, rgba(0,0,0,0.35) 56%)";
const HIGHLIGHT_SELECTED = "rgba(20, 85, 30, 0.55)";
const HIGHLIGHT_CHECK = "rgba(255, 0, 0, 0.55)";

interface BoardProps {
  fen: string;
  orientation: ChessColor;
  lastMove: { from: Square; to: Square } | null;
  kingInCheckSquare: Square | null;
  isInteractive: boolean;
  legalMovesFrom: (square: Square) => Square[];
  pieceAt: (square: Square) => { type: string; color: ChessColor } | null;
  onMove: (from: Square, to: Square, promotion?: string) => boolean;
  /** Static arrows to render on top of the board. */
  arrows?: { startSquare: string; endSquare: string; color: string }[];
}

function isPromotionMove(
  from: Square,
  to: Square,
  pieceAt: BoardProps["pieceAt"],
  orientation: ChessColor
) {
  const piece = pieceAt(from);
  if (!piece || piece.type !== "p") return false;
  if (piece.color !== orientation) return false;
  return (orientation === "w" && to[1] === "8") || (orientation === "b" && to[1] === "1");
}

interface PromotionDialogProps {
  color: ChessColor;
  onSelect: (piece: "q" | "r" | "b" | "n") => void;
  onCancel: () => void;
}

function PromotionDialog({ color, onSelect, onCancel }: PromotionDialogProps) {
  const symbols: Record<"q" | "r" | "b" | "n", string> =
    color === "w"
      ? { q: "♕", r: "♖", b: "♗", n: "♘" }
      : { q: "♛", r: "♜", b: "♝", n: "♞" };
  const labels: Record<"q" | "r" | "b" | "n", string> = {
    q: "Ферзь",
    r: "Ладья",
    b: "Слон",
    n: "Конь",
  };
  const order: Array<"q" | "r" | "b" | "n"> = ["q", "r", "b", "n"];
  return (
    <div
      className="absolute inset-0 z-20 flex items-center justify-center bg-black/60 backdrop-blur-sm"
      onClick={onCancel}
    >
      <div
        className="grid grid-cols-4 gap-2 rounded-lg border border-white/10 bg-neutral-900 p-3 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {order.map((p) => (
          <button
            key={p}
            onClick={() => onSelect(p)}
            className="flex h-20 w-20 flex-col items-center justify-center rounded-md bg-white/5 text-5xl text-white transition-colors hover:bg-emerald-500/30"
            title={labels[p]}
          >
            <span>{symbols[p]}</span>
            <span className="mt-1 text-[10px] uppercase text-white/60">{labels[p]}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export default function Board({
  fen,
  orientation,
  lastMove,
  kingInCheckSquare,
  isInteractive,
  legalMovesFrom,
  pieceAt,
  onMove,
  arrows,
}: BoardProps) {
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [legalDestinations, setLegalDestinations] = useState<Square[]>([]);
  const [pendingPromotion, setPendingPromotion] = useState<{
    from: Square;
    to: Square;
  } | null>(null);

  const squareStyles = useMemo(() => {
    const styles: Record<string, React.CSSProperties> = {};
    if (lastMove) {
      styles[lastMove.from] = { background: HIGHLIGHT_LAST_MOVE };
      styles[lastMove.to] = { background: HIGHLIGHT_LAST_MOVE };
    }
    if (selectedSquare) {
      styles[selectedSquare] = {
        ...styles[selectedSquare],
        background: HIGHLIGHT_SELECTED,
      };
    }
    legalDestinations.forEach((sq) => {
      const target = pieceAt(sq);
      styles[sq] = {
        ...styles[sq],
        backgroundImage: target ? HIGHLIGHT_LEGAL_CAPTURE : HIGHLIGHT_LEGAL_DOT,
      };
    });
    if (kingInCheckSquare) {
      styles[kingInCheckSquare] = {
        ...styles[kingInCheckSquare],
        background: HIGHLIGHT_CHECK,
      };
    }
    return styles;
  }, [lastMove, selectedSquare, legalDestinations, kingInCheckSquare, pieceAt]);

  const clearSelection = () => {
    setSelectedSquare(null);
    setLegalDestinations([]);
  };

  const handleSquareClick = (square: Square) => {
    if (!isInteractive || pendingPromotion) return;
    if (selectedSquare && legalDestinations.includes(square)) {
      if (isPromotionMove(selectedSquare, square, pieceAt, orientation)) {
        setPendingPromotion({ from: selectedSquare, to: square });
        return;
      }
      const ok = onMove(selectedSquare, square);
      if (ok) clearSelection();
      return;
    }

    const piece = pieceAt(square);
    if (piece && piece.color === orientation) {
      setSelectedSquare(square);
      setLegalDestinations(legalMovesFrom(square));
    } else {
      clearSelection();
    }
  };

  const handlePieceDrop = (from: Square, to: Square): boolean => {
    if (!isInteractive) return false;
    const piece = pieceAt(from);
    if (!piece || piece.color !== orientation) return false;
    // Validate it's a legal destination first.
    const legals = legalMovesFrom(from);
    if (!legals.includes(to)) return false;
    if (isPromotionMove(from, to, pieceAt, orientation)) {
      setPendingPromotion({ from, to });
      return false;
    }
    const ok = onMove(from, to);
    if (ok) clearSelection();
    return ok;
  };

  const onPromotionSelect = (p: "q" | "r" | "b" | "n") => {
    if (!pendingPromotion) return;
    const ok = onMove(pendingPromotion.from, pendingPromotion.to, p);
    setPendingPromotion(null);
    if (ok) clearSelection();
  };

  return (
    <div className="relative w-full">
      <Chessboard
        options={{
          position: fen,
          boardOrientation: orientation === "w" ? "white" : "black",
          squareStyles,
          darkSquareStyle: { backgroundColor: DARK_SQUARE },
          lightSquareStyle: { backgroundColor: LIGHT_SQUARE },
          boardStyle: {
            borderRadius: 8,
            boxShadow: "0 8px 32px rgba(0,0,0,0.5)",
          },
          allowDragging: isInteractive,
          allowDrawingArrows: false,
          arrows: arrows ?? [],
          onSquareClick: ({ square }) => handleSquareClick(square as Square),
          onPieceDrop: ({ sourceSquare, targetSquare }) => {
            if (!targetSquare) return false;
            return handlePieceDrop(sourceSquare as Square, targetSquare as Square);
          },
        }}
      />
      {pendingPromotion && (
        <PromotionDialog
          color={orientation}
          onSelect={onPromotionSelect}
          onCancel={() => setPendingPromotion(null)}
        />
      )}
    </div>
  );
}
