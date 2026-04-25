"use client";

import { useMemo } from "react";
import type { EvalScore } from "@/types/analysis";
import { CLASSIFICATION_META, scoreToCp } from "@/lib/analysis";
import type { Classification } from "@/types/analysis";

interface Point {
  ply: number;
  cpClamped: number;
  classification?: Classification;
}

interface EvalGraphProps {
  /** White-perspective evals across all positions, including the starting one
   *  (length = moves.length + 1). */
  evals: EvalScore[];
  classifications: Classification[];
  /** 0 = starting position, 1..N = after ply k. */
  selectedPly: number;
  onSelect: (ply: number) => void;
}

const PAD_X = 28;
const PAD_Y = 14;
const HEIGHT = 160;
const MAX_PAWNS = 10;

export default function EvalGraph({
  evals,
  classifications,
  selectedPly,
  onSelect,
}: EvalGraphProps) {
  const points: Point[] = useMemo(() => {
    return evals.map((e, i) => ({
      ply: i,
      cpClamped: clamp(scoreToCp(e), -MAX_PAWNS * 100, MAX_PAWNS * 100),
      classification: i === 0 ? undefined : classifications[i - 1],
    }));
  }, [evals, classifications]);

  if (points.length === 0) {
    return (
      <div className="flex h-40 items-center justify-center text-sm text-white/40">
        Нет данных для графика
      </div>
    );
  }

  const width = Math.max(320, points.length * 14);
  const innerW = width - PAD_X * 2;
  const innerH = HEIGHT - PAD_Y * 2;

  const xFor = (ply: number) =>
    PAD_X + (points.length === 1 ? 0 : (ply / (points.length - 1)) * innerW);
  const yFor = (cp: number) => {
    // cp -1000..+1000 → top..bottom, white at top
    const norm = cp / (MAX_PAWNS * 100); // -1..+1
    return PAD_Y + (1 - (norm + 1) / 2) * innerH;
  };

  const midY = yFor(0);

  // Build the area path (white above zero, black below) by closing the polyline
  // to a baseline at midY.
  const linePath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${xFor(p.ply)} ${yFor(p.cpClamped)}`)
    .join(" ");
  const areaPath =
    `M ${xFor(points[0].ply)} ${midY} ` +
    points.map((p) => `L ${xFor(p.ply)} ${yFor(p.cpClamped)}`).join(" ") +
    ` L ${xFor(points[points.length - 1].ply)} ${midY} Z`;

  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.03] p-2">
      <div className="overflow-x-auto">
        <svg
          width={width}
          height={HEIGHT}
          viewBox={`0 0 ${width} ${HEIGHT}`}
          className="block"
          role="img"
          aria-label="График оценки партии"
        >
          {/* Background halves */}
          <rect
            x={0}
            y={0}
            width={width}
            height={midY}
            fill="rgba(255,255,255,0.03)"
          />
          <rect
            x={0}
            y={midY}
            width={width}
            height={HEIGHT - midY}
            fill="rgba(0,0,0,0.25)"
          />

          {/* Eval area */}
          <path d={areaPath} fill="rgba(255,255,255,0.55)" />

          {/* Zero line */}
          <line
            x1={PAD_X}
            x2={width - PAD_X}
            y1={midY}
            y2={midY}
            stroke="rgba(255,255,255,0.25)"
            strokeDasharray="3 3"
          />

          {/* Eval line */}
          <path
            d={linePath}
            fill="none"
            stroke="rgba(255,255,255,0.85)"
            strokeWidth={1.5}
          />

          {/* Per-ply markers */}
          {points.map((p) => {
            const meta = p.classification
              ? CLASSIFICATION_META[p.classification]
              : null;
            const isSelected = p.ply === selectedPly;
            return (
              <g
                key={p.ply}
                onClick={() => onSelect(p.ply)}
                style={{ cursor: "pointer" }}
              >
                {/* Hit area */}
                <rect
                  x={xFor(p.ply) - 8}
                  y={0}
                  width={16}
                  height={HEIGHT}
                  fill="transparent"
                />
                <circle
                  cx={xFor(p.ply)}
                  cy={yFor(p.cpClamped)}
                  r={isSelected ? 5 : meta ? 3.5 : 2}
                  fill={meta?.color ?? "rgba(255,255,255,0.7)"}
                  stroke={isSelected ? "white" : "transparent"}
                  strokeWidth={isSelected ? 2 : 0}
                />
              </g>
            );
          })}

          {/* Y-axis labels */}
          <text
            x={4}
            y={PAD_Y + 8}
            fontSize={10}
            fill="rgba(255,255,255,0.55)"
          >
            +{MAX_PAWNS}
          </text>
          <text
            x={4}
            y={HEIGHT - PAD_Y + 4}
            fontSize={10}
            fill="rgba(255,255,255,0.55)"
          >
            −{MAX_PAWNS}
          </text>
        </svg>
      </div>
    </div>
  );
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}
