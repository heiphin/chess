"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Chess, type Square } from "chess.js";
import Board from "@/components/chess/Board";
import { cn } from "@/lib/utils";
import type { ChessColor } from "@/types/chess";

interface PuzzleBoardProps {
  puzzleId: string;
  fen: string;
  solution: string[];
  lastMove: string | null;
  onResolved: (result: { solved: boolean; attempts: number }) => void;
}

type Status = "playing" | "solved";

const OPP_REPLY_DELAY_MS = 350;
const SHAKE_DURATION_MS = 420;

export default function PuzzleBoard({
  puzzleId,
  fen,
  solution,
  lastMove,
  onResolved,
}: PuzzleBoardProps) {
  const userColor: ChessColor = fen.split(" ")[1] === "w" ? "w" : "b";

  const chessRef = useRef<Chess>(new Chess(fen));
  const [chessFen, setChessFen] = useState(fen);
  const [stepIdx, setStepIdx] = useState(0);
  const [attempts, setAttempts] = useState(1);
  const [status, setStatus] = useState<Status>("playing");
  const [feedback, setFeedback] = useState<"none" | "wrong" | "right">("none");
  const [shaking, setShaking] = useState(false);
  const resolvedRef = useRef(false);

  // Reset whole state when the puzzle changes.
  useEffect(() => {
    chessRef.current = new Chess(fen);
    setChessFen(fen);
    setStepIdx(0);
    setAttempts(1);
    setStatus("playing");
    setFeedback("none");
    setShaking(false);
    resolvedRef.current = false;
  }, [puzzleId, fen]);

  const lastMoveSquares = useMemo(() => {
    if (!lastMove || lastMove.length < 4) return null;
    return {
      from: lastMove.slice(0, 2) as Square,
      to: lastMove.slice(2, 4) as Square,
    };
  }, [lastMove]);

  const [highlightedLastMove, setHighlightedLastMove] = useState(lastMoveSquares);
  useEffect(() => {
    setHighlightedLastMove(lastMoveSquares);
  }, [lastMoveSquares]);

  const pieceAt = useCallback(
    (sq: Square) => {
      const p = chessRef.current.get(sq);
      if (!p) return null;
      return { type: p.type, color: p.color as ChessColor };
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [chessFen]
  );

  const legalMovesFrom = useCallback(
    (sq: Square): Square[] => {
      return chessRef.current
        .moves({ square: sq, verbose: true })
        .map((m) => m.to as Square);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [chessFen]
  );

  const inCheck = chessRef.current.inCheck();
  const kingSq = inCheck ? findKing(chessRef.current, chessRef.current.turn() as ChessColor) : null;

  const playOpponentReply = useCallback((idx: number) => {
    const reply = solution[idx];
    if (!reply || reply.length < 4) return;
    try {
      chessRef.current.move({
        from: reply.slice(0, 2) as Square,
        to: reply.slice(2, 4) as Square,
        promotion:
          reply.length === 5 ? (reply[4] as "q" | "r" | "b" | "n") : "q",
      });
      setChessFen(chessRef.current.fen());
      setHighlightedLastMove({
        from: reply.slice(0, 2) as Square,
        to: reply.slice(2, 4) as Square,
      });
      setStepIdx(idx + 1);
    } catch {
      /* malformed solution — bail */
    }
  }, [solution]);

  const handleMove = useCallback(
    (from: Square, to: Square, promotion?: string): boolean => {
      if (status !== "playing") return false;
      const expected = solution[stepIdx];
      if (!expected) return false;

      const expFrom = expected.slice(0, 2);
      const expTo = expected.slice(2, 4);
      const expPromo = expected.length === 5 ? expected[4] : undefined;

      const matches =
        from === expFrom &&
        to === expTo &&
        (!expPromo || !promotion || promotion === expPromo);

      if (!matches) {
        // Wrong move — shake, increment attempts, leave board untouched.
        setShaking(true);
        setFeedback("wrong");
        setAttempts((a) => a + 1);
        window.setTimeout(() => setShaking(false), SHAKE_DURATION_MS);
        return false;
      }

      // Correct move — apply it.
      try {
        chessRef.current.move({
          from,
          to,
          promotion: (promotion ?? expPromo ?? "q") as
            | "q"
            | "r"
            | "b"
            | "n",
        });
      } catch {
        return false;
      }
      setChessFen(chessRef.current.fen());
      setHighlightedLastMove({ from, to });
      setFeedback("right");
      window.setTimeout(() => setFeedback((f) => (f === "right" ? "none" : f)), 400);

      const nextIdx = stepIdx + 1;
      if (nextIdx >= solution.length) {
        setStepIdx(nextIdx);
        setStatus("solved");
        if (!resolvedRef.current) {
          resolvedRef.current = true;
          onResolved({ solved: true, attempts });
        }
        return true;
      }

      // Schedule opponent's auto-reply.
      setStepIdx(nextIdx);
      window.setTimeout(() => {
        playOpponentReply(nextIdx);
      }, OPP_REPLY_DELAY_MS);

      return true;
    },
    [status, solution, stepIdx, attempts, onResolved, playOpponentReply]
  );

  /** Arrows shown after solving — only the user's moves, in emerald. */
  const successArrows = useMemo(() => {
    if (status !== "solved") return [];
    return solution
      .filter((_, i) => i % 2 === 0)
      .map((uci) => ({
        startSquare: uci.slice(0, 2),
        endSquare: uci.slice(2, 4),
        color: "rgba(52, 211, 153, 0.7)",
      }));
  }, [status, solution]);

  // After we display solved arrows, reset the chess state to the puzzle start
  // FEN so arrows render meaningfully (over the original position).
  const arrowsFen = useMemo(() => {
    if (status !== "solved") return chessFen;
    return fen;
  }, [status, chessFen, fen]);

  const arrowsBoard = useMemo(() => new Chess(arrowsFen), [arrowsFen]);

  return (
    <div className="relative">
      <div
        className={cn(
          "relative rounded-lg transition-shadow",
          shaking && "puzzle-shake",
          status === "solved" &&
            "ring-2 ring-emerald-400/70 shadow-[0_0_28px_rgba(52,211,153,0.35)]"
        )}
      >
        <Board
          fen={status === "solved" ? arrowsFen : chessFen}
          orientation={userColor}
          lastMove={status === "solved" ? null : highlightedLastMove}
          kingInCheckSquare={status === "solved" ? null : kingSq}
          isInteractive={status === "playing"}
          legalMovesFrom={
            status === "solved"
              ? () => []
              : legalMovesFrom
          }
          pieceAt={
            status === "solved"
              ? (sq) => {
                  const p = arrowsBoard.get(sq);
                  if (!p) return null;
                  return { type: p.type, color: p.color as ChessColor };
                }
              : pieceAt
          }
          onMove={handleMove}
          arrows={successArrows}
        />
      </div>

      {/* Inline feedback chip on top of the board (doesn't disturb layout). */}
      {feedback === "wrong" && status === "playing" && (
        <div className="pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 rounded-md border border-red-500/50 bg-red-500/20 px-3 py-1 text-xs font-semibold text-red-200 shadow-lg backdrop-blur-sm">
          Неверно, попробуйте ещё раз
        </div>
      )}
      {status === "solved" && (
        <div className="pointer-events-none absolute left-1/2 top-3 -translate-x-1/2 rounded-md border border-emerald-400/60 bg-emerald-500/25 px-3 py-1 text-xs font-semibold text-emerald-200 shadow-lg backdrop-blur-sm">
          Решено! Стрелки показывают правильные ходы
        </div>
      )}
    </div>
  );
}

function findKing(c: Chess, color: ChessColor): Square | null {
  const board = c.board();
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      const sq = board[r][f];
      if (sq && sq.type === "k" && sq.color === color) {
        const file = String.fromCharCode("a".charCodeAt(0) + f);
        const rank = 8 - r;
        return (file + rank) as Square;
      }
    }
  }
  return null;
}
