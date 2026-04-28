import type { AnalysisResult, Provider } from "@/lib/analyze";

const META: Record<
  Provider,
  { label: string; classes: string; iconColor: string }
> = {
  openai: {
    label: "Scored by OpenAI",
    classes: "bg-emerald-50 text-emerald-800 border-emerald-200",
    iconColor: "#10b981",
  },
  anthropic: {
    label: "Scored by Claude",
    classes: "bg-amber-50 text-amber-800 border-amber-200",
    iconColor: "#f59e0b",
  },
  heuristic: {
    label: "Heuristic fallback",
    classes: "bg-slate-100 text-slate-700 border-slate-200",
    iconColor: "#64748b",
  },
};

export function ProviderBadge({ result }: { result: AnalysisResult }) {
  const meta = META[result.provider];
  const showNote = !!result.providerNote;

  return (
    <div className="flex flex-col items-start gap-1.5 sm:items-end">
      <span
        className={`pill border ${meta.classes} font-medium`}
        title={result.providerNote || meta.label}
      >
        <span
          aria-hidden
          className="inline-block h-2 w-2 rounded-full"
          style={{ backgroundColor: meta.iconColor }}
        />
        {meta.label}
      </span>
      {showNote && (
        <p className="max-w-xs text-right text-[11px] leading-snug text-slate-500">
          {result.providerNote}
        </p>
      )}
    </div>
  );
}
