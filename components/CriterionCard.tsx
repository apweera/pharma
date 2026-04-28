import type { CriterionScore } from "@/lib/analyze";
import { colorFor } from "./ScoreRing";

interface CriterionCardProps {
  criterion: CriterionScore;
  icon: React.ReactNode;
}

export function CriterionCard({ criterion, icon }: CriterionCardProps) {
  const color = colorFor(criterion.score);

  return (
    <div className="card p-5 flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
            style={{ backgroundColor: `${color}1a`, color }}
          >
            {icon}
          </div>
          <div>
            <h3 className="text-base font-semibold text-slate-900 leading-tight">
              {criterion.label}
            </h3>
            <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500">
              <GradeBadge grade={criterion.grade} />
              <span>·</span>
              <span>{criterion.score}/100</span>
            </div>
          </div>
        </div>
      </div>

      <ScoreBar score={criterion.score} color={color} />

      {criterion.summary && (
        <p className="text-sm text-slate-600 leading-relaxed">
          {criterion.summary}
        </p>
      )}

      <details className="group">
        <summary className="cursor-pointer list-none text-sm font-medium text-brand-700 hover:text-brand-800 select-none">
          <span className="inline-flex items-center gap-1">
            View details
            <svg
              className="h-4 w-4 transition-transform group-open:rotate-180"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M19 9l-7 7-7-7"
              />
            </svg>
          </span>
        </summary>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <BulletList
            title="Strengths"
            tone="positive"
            items={criterion.strengths}
          />
          <BulletList
            title="Weaknesses"
            tone="negative"
            items={criterion.weaknesses}
          />
          <BulletList
            title="Recommendations"
            tone="action"
            items={criterion.recommendations}
            className="sm:col-span-2"
          />
          {criterion.evidence.length > 0 && (
            <div className="sm:col-span-2">
              <h4 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Evidence from page
              </h4>
              <ul className="space-y-1.5">
                {criterion.evidence.map((e, i) => (
                  <li
                    key={i}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700 italic"
                  >
                    “{e}”
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </details>
    </div>
  );
}

function ScoreBar({ score, color }: { score: number; color: string }) {
  return (
    <div
      className="h-2 w-full overflow-hidden rounded-full bg-slate-100"
      role="progressbar"
      aria-valuenow={score}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className="h-full rounded-full transition-all duration-700"
        style={{ width: `${Math.max(0, Math.min(100, score))}%`, backgroundColor: color }}
      />
    </div>
  );
}

function BulletList({
  title,
  items,
  tone,
  className,
}: {
  title: string;
  items: string[];
  tone: "positive" | "negative" | "action";
  className?: string;
}) {
  if (!items.length) return null;
  const toneClass =
    tone === "positive"
      ? "text-emerald-700"
      : tone === "negative"
        ? "text-rose-700"
        : "text-brand-700";
  const dot =
    tone === "positive"
      ? "bg-emerald-500"
      : tone === "negative"
        ? "bg-rose-500"
        : "bg-brand-500";

  return (
    <div className={className}>
      <h4
        className={`mb-1.5 text-xs font-semibold uppercase tracking-wider ${toneClass}`}
      >
        {title}
      </h4>
      <ul className="space-y-1.5">
        {items.map((item, i) => (
          <li key={i} className="flex gap-2 text-sm text-slate-700">
            <span
              className={`mt-1.5 inline-block h-1.5 w-1.5 shrink-0 rounded-full ${dot}`}
            />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function GradeBadge({ grade }: { grade: "A" | "B" | "C" | "D" | "F" }) {
  const palette: Record<string, string> = {
    A: "bg-emerald-100 text-emerald-800",
    B: "bg-brand-100 text-brand-800",
    C: "bg-amber-100 text-amber-800",
    D: "bg-orange-100 text-orange-800",
    F: "bg-rose-100 text-rose-800",
  };
  return (
    <span
      className={`pill ${palette[grade]} font-semibold`}
      aria-label={`Grade ${grade}`}
    >
      {grade}
    </span>
  );
}
