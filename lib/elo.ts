/**
 * Standard ELO calculation.
 * K-factor is fixed at 32 (matches the SQL `finish_room` function).
 */
const K_FACTOR = 32;

export function expectedScore(rating: number, opponentRating: number): number {
  return 1 / (1 + Math.pow(10, (opponentRating - rating) / 400));
}

export function eloChange(
  rating: number,
  opponentRating: number,
  score: 0 | 0.5 | 1
): number {
  return Math.round(K_FACTOR * (score - expectedScore(rating, opponentRating)));
}
