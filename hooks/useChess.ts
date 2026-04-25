"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { Chess, type Move, type Square } from "chess.js";
import type { ChessColor, GameResult } from "@/types/chess";

export interface UseChessReturn {
  fen: string;
  pgn: string;
  turn: ChessColor;
  history: Move[];
  legalMovesFrom: (square: Square) => Square[];
  lastMove: { from: Square; to: Square } | null;
  inCheck: boolean;
  kingSquare: Square | null;
  isGameOver: boolean;
  result: GameResult | null;
  capturedByWhite: string[];
  capturedByBlack: string[];
  pieceAt: (square: Square) => { type: string; color: ChessColor } | null;
  makeMove: (from: Square, to: Square, promotion?: string) => Move | null;
  loadPgn: (pgn: string) => void;
  reset: () => void;
  forceResult: (result: GameResult) => void;
}

const STARTING_PIECES: Record<string, number> = {
  p: 8,
  n: 2,
  b: 2,
  r: 2,
  q: 1,
};

function computeCaptured(chess: Chess) {
  const board = chess.board();
  const counts = {
    w: { p: 0, n: 0, b: 0, r: 0, q: 0 },
    b: { p: 0, n: 0, b: 0, r: 0, q: 0 },
  } as Record<ChessColor, Record<string, number>>;
  for (const row of board) {
    for (const sq of row) {
      if (!sq) continue;
      if (sq.type === "k") continue;
      counts[sq.color as ChessColor][sq.type] += 1;
    }
  }

  const capturedByWhite: string[] = [];
  const capturedByBlack: string[] = [];
  (Object.keys(STARTING_PIECES) as Array<keyof typeof STARTING_PIECES>).forEach((piece) => {
    const startCount = STARTING_PIECES[piece];
    const missingBlack = Math.max(0, startCount - counts.b[piece]);
    const missingWhite = Math.max(0, startCount - counts.w[piece]);
    for (let i = 0; i < missingBlack; i++) capturedByWhite.push(piece);
    for (let i = 0; i < missingWhite; i++) capturedByBlack.push(piece);
  });
  return { capturedByWhite, capturedByBlack };
}

function computeResult(chess: Chess): GameResult | null {
  if (chess.isCheckmate()) {
    const winner: ChessColor = chess.turn() === "w" ? "b" : "w";
    return { winner, reason: "checkmate" };
  }
  if (chess.isStalemate()) {
    return { winner: "draw", reason: "stalemate" };
  }
  if (chess.isInsufficientMaterial()) {
    return { winner: "draw", reason: "insufficient" };
  }
  if (chess.isDraw()) {
    return { winner: "draw", reason: "draw" };
  }
  return null;
}

function findKingSquare(chess: Chess, color: ChessColor): Square | null {
  const board = chess.board();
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

export function useChess(): UseChessReturn {
  const chessRef = useRef(new Chess());
  const [fen, setFen] = useState(chessRef.current.fen());
  const [forcedResult, setForcedResult] = useState<GameResult | null>(null);

  const refresh = useCallback(() => {
    setFen(chessRef.current.fen());
  }, []);

  const makeMove = useCallback(
    (from: Square, to: Square, promotion?: string): Move | null => {
      if (forcedResult) return null;
      try {
        const move = chessRef.current.move({
          from,
          to,
          promotion: (promotion as "q" | "r" | "b" | "n" | undefined) ?? "q",
        });
        if (move) refresh();
        return move ?? null;
      } catch {
        return null;
      }
    },
    [refresh, forcedResult]
  );

  const reset = useCallback(() => {
    chessRef.current = new Chess();
    setForcedResult(null);
    refresh();
  }, [refresh]);

  const loadPgn = useCallback(
    (pgn: string) => {
      try {
        chessRef.current.loadPgn(pgn);
      } catch {
        chessRef.current = new Chess();
      }
      setForcedResult(null);
      refresh();
    },
    [refresh]
  );

  const forceResult = useCallback((r: GameResult) => {
    setForcedResult(r);
  }, []);

  const legalMovesFrom = useCallback(
    (square: Square) => {
      const moves = chessRef.current.moves({ square, verbose: true }) as Move[];
      return moves.map((m) => m.to as Square);
    },
    // re-bind whenever position changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [fen]
  );

  const pieceAt = useCallback(
    (square: Square) => {
      const p = chessRef.current.get(square);
      if (!p) return null;
      return { type: p.type, color: p.color as ChessColor };
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [fen]
  );

  const history = useMemo(
    () => chessRef.current.history({ verbose: true }) as Move[],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [fen]
  );

  const lastMove = useMemo(() => {
    if (history.length === 0) return null;
    const last = history[history.length - 1];
    return { from: last.from as Square, to: last.to as Square };
  }, [history]);

  const turn = chessRef.current.turn() as ChessColor;
  const inCheck = chessRef.current.inCheck();
  const kingSquare = inCheck ? findKingSquare(chessRef.current, turn) : null;

  const naturalResult = useMemo(
    () => computeResult(chessRef.current),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [fen]
  );
  const result = forcedResult ?? naturalResult;
  const isGameOver = !!result;

  const { capturedByWhite, capturedByBlack } = useMemo(
    () => computeCaptured(chessRef.current),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [fen]
  );

  return {
    fen,
    pgn: chessRef.current.pgn(),
    turn,
    history,
    legalMovesFrom,
    lastMove,
    inCheck,
    kingSquare,
    isGameOver,
    result,
    capturedByWhite,
    capturedByBlack,
    pieceAt,
    makeMove,
    loadPgn,
    reset,
    forceResult,
  };
}
