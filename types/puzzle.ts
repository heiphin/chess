/**
 * Normalized puzzle shape served to the client. Both the daily lichess feed
 * and our DB-backed puzzles get reshaped into this before crossing the wire.
 */
export interface PuzzleData {
  id: string;
  /** FEN the user sees: the position AFTER the opponent's setup move was played. */
  fen: string;
  /** UCI moves alternating user→opponent→user→…, starting with the user's first move. */
  solution: string[];
  /** UCI of the move that was just played (for last-move highlight). May be null. */
  lastMove: string | null;
  themes: string[];
  rating: number;
  source: "daily" | "db";
}
