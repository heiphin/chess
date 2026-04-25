interface SparklineProps {
  values: number[];
  width?: number;
  height?: number;
}

/**
 * Pure SVG sparkline of rating progression. No gradients, no fill — just a
 * thin line with a marker on the latest value.
 */
export default function Sparkline({
  values,
  width = 110,
  height = 26,
}: SparklineProps) {
  if (values.length < 2) {
    return <span className="text-xs text-white/30">—</span>;
  }

  const PAD = 2;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;

  const xFor = (i: number) =>
    PAD + (i / (values.length - 1)) * (width - 2 * PAD);
  const yFor = (v: number) =>
    PAD + (1 - (v - min) / range) * (height - 2 * PAD);

  const d = values
    .map((v, i) => `${i === 0 ? "M" : "L"} ${xFor(i).toFixed(1)} ${yFor(v).toFixed(1)}`)
    .join(" ");

  const last = values[values.length - 1];
  const first = values[0];
  const trendingUp = last >= first;
  const stroke = trendingUp ? "#34d399" : "#f87171";

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="block"
      role="img"
      aria-label={`Рейтинг ${first} → ${last}`}
    >
      <path d={d} fill="none" stroke={stroke} strokeWidth={1.25} />
      <circle
        cx={xFor(values.length - 1)}
        cy={yFor(last)}
        r={1.75}
        fill={stroke}
      />
    </svg>
  );
}
