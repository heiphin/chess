import { NextResponse } from "next/server";
import { Chess, type Square } from "chess.js";
import { createClient } from "@/lib/supabase/server";
import type { PuzzleData } from "@/types/puzzle";

/**
 * Pick a truly random puzzle (no rating filter). For authenticated users
 * the existing pick_random_puzzle RPC already excludes already-attempted
 * puzzles via auth.uid(); for anonymous callers it just picks any row.
 *
 * The wide rating bounds effectively disable the rating window — we want
 * the user to see whatever lands first.
 */
export async function GET() {
  const supabase = await createClient();

  const { data, error } = await supabase.rpc("pick_random_puzzle", {
    p_min_rating: 0,
    p_max_rating: 10_000,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const row = (data ?? [])[0];
  if (!row) {
    return NextResponse.json(
      { error: "Подходящих задач не нашлось. Заполните таблицу puzzles." },
      { status: 404 }
    );
  }

  return NextResponse.json(normalize(row));
}

function normalize(row: {
  puzzle_id: string;
  fen: string;
  moves: string;
  rating: number;
  themes: string | null;
}): PuzzleData {
  // Lichess CSV format: FEN is the position BEFORE the setup move. Moves[0]
  // is the opponent's setup that we replay so the user lands on their turn.
  const moves = row.moves.split(/\s+/).filter(Boolean);
  const board = new Chess(row.fen);
  let lastMove: string | null = null;
  if (moves.length > 0) {
    try {
      board.move({
        from: moves[0].slice(0, 2) as Square,
        to: moves[0].slice(2, 4) as Square,
        promotion:
          moves[0].length === 5
            ? (moves[0][4] as "q" | "r" | "b" | "n")
            : undefined,
      });
      lastMove = moves[0];
    } catch {
      // Malformed setup — fall through with original FEN.
    }
  }
  const themes = (row.themes ?? "").split(/\s+/).filter(Boolean);
  return {
    id: row.puzzle_id,
    fen: board.fen(),
    solution: moves.slice(1),
    lastMove,
    themes,
    rating: row.rating,
    source: "db",
  };
}
