"use client";

import { useEffect, useState } from "react";

/** Time until the next 00:00 UTC, refreshed every second. */
function msUntilNextUtcMidnight(): number {
  const now = Date.now();
  const d = new Date();
  d.setUTCHours(24, 0, 0, 0);
  return Math.max(0, d.getTime() - now);
}

function format(ms: number): string {
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
}

export default function CountdownTimer() {
  const [remaining, setRemaining] = useState<number | null>(null);
  useEffect(() => {
    setRemaining(msUntilNextUtcMidnight());
    const t = window.setInterval(
      () => setRemaining(msUntilNextUtcMidnight()),
      1000
    );
    return () => window.clearInterval(t);
  }, []);

  if (remaining == null) {
    // Avoid hydration mismatch — server renders nothing until client mounts.
    return <span className="font-mono tabular-nums text-white/40">--:--:--</span>;
  }
  return (
    <span className="font-mono tabular-nums text-white/80">
      {format(remaining)}
    </span>
  );
}
