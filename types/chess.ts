export type ChessColor = "w" | "b";
export type PlayerColorChoice = "white" | "black" | "random";

export type DifficultyLevel = "beginner" | "easy" | "medium" | "hard" | "master";

export interface DifficultyConfig {
  id: DifficultyLevel;
  label: string;
  depth: number;
  description: string;
}

export const DIFFICULTY_LEVELS: DifficultyConfig[] = [
  { id: "beginner", label: "Новичок", depth: 1, description: "Делает простые ходы" },
  { id: "easy", label: "Лёгкий", depth: 3, description: "Видит на пару ходов вперёд" },
  { id: "medium", label: "Средний", depth: 7, description: "Хороший соперник" },
  { id: "hard", label: "Сложный", depth: 12, description: "Серьёзный вызов" },
  { id: "master", label: "Мастер", depth: 18, description: "Очень сильный движок" },
];

export type TimeControlId = "bullet" | "blitz" | "rapid";

export interface TimeControlConfig {
  id: TimeControlId;
  label: string;
  initialMs: number;
  incrementMs: number;
  description: string;
}

export const TIME_CONTROLS: TimeControlConfig[] = [
  { id: "bullet", label: "Пуля", initialMs: 60_000, incrementMs: 0, description: "1 минута" },
  { id: "blitz", label: "Блиц", initialMs: 180_000, incrementMs: 2_000, description: "3 + 2" },
  { id: "rapid", label: "Рапид", initialMs: 600_000, incrementMs: 0, description: "10 минут" },
];

export interface GameSettings {
  difficulty: DifficultyLevel;
  timeControl: TimeControlId;
  playerColor: PlayerColorChoice;
}

export type GameEndReason =
  | "checkmate"
  | "stalemate"
  | "draw"
  | "timeout"
  | "resign"
  | "agreed-draw"
  | "insufficient";

export interface GameResult {
  winner: ChessColor | "draw";
  reason: GameEndReason;
}
