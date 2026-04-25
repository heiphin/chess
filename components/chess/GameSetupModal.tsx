"use client";

import { useState } from "react";
import Modal from "./Modal";
import { cn } from "@/lib/utils";
import {
  DIFFICULTY_LEVELS,
  TIME_CONTROLS,
  type DifficultyLevel,
  type GameSettings,
  type PlayerColorChoice,
  type TimeControlId,
} from "@/types/chess";

interface GameSetupModalProps {
  open: boolean;
  onClose: () => void;
  onStart: (settings: GameSettings) => void;
  initial?: Partial<GameSettings>;
}

export default function GameSetupModal({ open, onClose, onStart, initial }: GameSetupModalProps) {
  const [difficulty, setDifficulty] = useState<DifficultyLevel>(initial?.difficulty ?? "medium");
  const [timeControl, setTimeControl] = useState<TimeControlId>(initial?.timeControl ?? "blitz");
  const [playerColor, setPlayerColor] = useState<PlayerColorChoice>(initial?.playerColor ?? "white");

  const handleStart = () => {
    onStart({ difficulty, timeControl, playerColor });
  };

  return (
    <Modal open={open} onClose={onClose} closeOnBackdrop={false}>
      <div className="space-y-5">
        <div>
          <h2 className="flex items-center gap-2 text-2xl font-bold">
            <span className="text-3xl">♟</span> Новая партия
          </h2>
          <p className="mt-1 text-sm text-white/60">
            Выберите сложность, контроль времени и цвет фигур.
          </p>
        </div>

        <section>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-white/60">
            Уровень сложности
          </h3>
          <div className="grid grid-cols-5 gap-2">
            {DIFFICULTY_LEVELS.map((d) => (
              <button
                key={d.id}
                onClick={() => setDifficulty(d.id)}
                className={cn(
                  "rounded-md border px-2 py-2 text-center text-xs transition-all",
                  difficulty === d.id
                    ? "border-emerald-400/70 bg-emerald-500/15 text-white"
                    : "border-white/10 bg-white/5 text-white/70 hover:bg-white/10"
                )}
              >
                <div className="font-semibold">{d.label}</div>
                <div className="mt-0.5 text-[10px] text-white/50">D{d.depth}</div>
              </button>
            ))}
          </div>
        </section>

        <section>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-white/60">
            Контроль времени
          </h3>
          <div className="grid grid-cols-3 gap-2">
            {TIME_CONTROLS.map((t) => (
              <button
                key={t.id}
                onClick={() => setTimeControl(t.id)}
                className={cn(
                  "rounded-md border px-3 py-3 text-left transition-all",
                  timeControl === t.id
                    ? "border-emerald-400/70 bg-emerald-500/15 text-white"
                    : "border-white/10 bg-white/5 text-white/70 hover:bg-white/10"
                )}
              >
                <div className="font-semibold">{t.label}</div>
                <div className="text-xs text-white/60">{t.description}</div>
              </button>
            ))}
          </div>
        </section>

        <section>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-white/60">
            Цвет фигур
          </h3>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { id: "white", label: "Белые", icon: "♔" },
                { id: "random", label: "Случайно", icon: "⚄" },
                { id: "black", label: "Чёрные", icon: "♚" },
              ] as const
            ).map((c) => (
              <button
                key={c.id}
                onClick={() => setPlayerColor(c.id)}
                className={cn(
                  "rounded-md border px-3 py-4 text-center transition-all",
                  playerColor === c.id
                    ? "border-emerald-400/70 bg-emerald-500/15 text-white"
                    : "border-white/10 bg-white/5 text-white/70 hover:bg-white/10"
                )}
              >
                <div className="text-3xl">{c.icon}</div>
                <div className="mt-1 text-sm font-semibold">{c.label}</div>
              </button>
            ))}
          </div>
        </section>

        <div className="flex justify-end gap-2">
          <button
            onClick={handleStart}
            className="rounded-md bg-emerald-500 px-6 py-2.5 font-semibold text-white transition-colors hover:bg-emerald-600"
          >
            Начать игру
          </button>
        </div>
      </div>
    </Modal>
  );
}
