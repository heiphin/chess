"use client";

import { useEffect, useRef } from "react";
import type { Move } from "chess.js";

interface MoveHistoryProps {
  history: Move[];
}

export default function MoveHistory({ history }: MoveHistoryProps) {
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [history.length]);

  const pairs: Array<{ index: number; white: Move; black?: Move }> = [];
  for (let i = 0; i < history.length; i += 2) {
    pairs.push({
      index: i / 2 + 1,
      white: history[i],
      black: history[i + 1],
    });
  }

  return (
    <div className="flex h-full flex-col rounded-lg border border-white/10 bg-white/5">
      <div className="border-b border-white/10 px-4 py-2 text-xs font-semibold uppercase tracking-wider text-white/60">
        Ходы
      </div>
      <div className="flex-1 overflow-y-auto">
        <div className="px-2 py-2">
          {pairs.length === 0 ? (
            <div className="px-2 py-4 text-sm text-white/40">Партия ещё не началась</div>
          ) : (
            <table className="w-full text-sm">
              <tbody>
                {pairs.map(({ index, white, black }) => (
                  <tr key={index} className="hover:bg-white/5">
                    <td className="w-10 py-1 pl-2 pr-1 text-right font-mono text-white/40">
                      {index}.
                    </td>
                    <td className="py-1 pr-2 font-medium text-white">{white.san}</td>
                    <td className="py-1 pr-2 font-medium text-white/90">{black?.san ?? ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <div ref={endRef} />
        </div>
      </div>
    </div>
  );
}
