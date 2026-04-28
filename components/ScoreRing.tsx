interface ScoreRingProps {
  score: number;
  size?: number;
  stroke?: number;
  label?: string;
}

export function ScoreRing({
  score,
  size = 120,
  stroke = 10,
  label,
}: ScoreRingProps) {
  const clamped = Math.max(0, Math.min(100, score));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;
  const color = colorFor(clamped);

  return (
    <div
      className="relative inline-flex items-center justify-center"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`${label ? label + ": " : ""}${clamped} out of 100`}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="#e2e8f0"
          strokeWidth={stroke}
          fill="none"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 700ms ease" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <div
          className="font-semibold leading-none"
          style={{ color, fontSize: size * 0.28 }}
        >
          {Math.round(clamped)}
        </div>
        <div className="text-[10px] uppercase tracking-wider text-slate-500 mt-1">
          / 100
        </div>
      </div>
    </div>
  );
}

export function colorFor(score: number): string {
  if (score >= 80) return "#10b981"; // emerald-500
  if (score >= 65) return "#3479fb"; // brand-500
  if (score >= 50) return "#f59e0b"; // amber-500
  return "#ef4444"; // red-500
}
