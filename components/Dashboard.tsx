import type { AnalysisResult, CriterionKey } from "@/lib/analyze";
import { CriterionCard } from "./CriterionCard";
import { ProviderBadge } from "./ProviderBadge";
import { ScoreRing } from "./ScoreRing";
import { SignalsPanel } from "./SignalsPanel";

const ICONS: Record<CriterionKey, React.ReactNode> = {
  semanticClarity: (
    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.8}
        d="M4 6h16M4 12h10M4 18h16"
      />
    </svg>
  ),
  schemaMarkup: (
    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.8}
        d="M8 5h8l4 4v10a2 2 0 01-2 2H6a2 2 0 01-2-2V7a2 2 0 012-2h2zm0 0v4h8M9 13l2 2 4-4"
      />
    </svg>
  ),
  clinicalClaims: (
    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.8}
        d="M9 19V6l3-3 3 3v13M5 12h14M5 16h14"
      />
    </svg>
  ),
  safetyInformation: (
    <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.8}
        d="M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7l8-4zM12 8v4m0 4h.01"
      />
    </svg>
  ),
};

export function Dashboard({ result }: { result: AnalysisResult }) {
  const verdict = verdictFor(result.overallScore);

  return (
    <div className="flex flex-col gap-6">
      <section className="card overflow-hidden">
        <div className="flex flex-col gap-6 p-6 sm:flex-row sm:items-center">
          <div className="flex shrink-0 flex-col items-center gap-2">
            <ScoreRing score={result.overallScore} size={140} stroke={12} label="Overall" />
            <div
              className="pill font-semibold"
              style={{
                backgroundColor: `${verdict.color}1a`,
                color: verdict.color,
              }}
            >
              Grade {result.overallGrade} · {verdict.label}
            </div>
          </div>

          <div className="flex-1">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <div className="text-xs font-medium uppercase tracking-wider text-slate-500">
                  Analyzed
                </div>
                <a
                  href={result.finalUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 inline-block break-all text-sm font-medium text-brand-700 hover:underline"
                >
                  {result.finalUrl}
                </a>
              </div>
              <ProviderBadge result={result} />
            </div>

            <h2 className="mt-3 text-xl font-semibold text-slate-900 sm:text-2xl">
              {result.headline}
            </h2>
            {result.executiveSummary && (
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {result.executiveSummary}
              </p>
            )}

            <div className="mt-4 flex flex-wrap gap-2">
              {result.criteria.map((c) => (
                <span
                  key={c.key}
                  className="pill border border-slate-200 bg-white text-slate-700"
                >
                  <span className="text-slate-500">{c.label}:</span>
                  <span className="font-semibold">{c.score}</span>
                </span>
              ))}
            </div>
          </div>
        </div>

        {result.topRecommendations.length > 0 && (
          <div className="border-t border-slate-200/70 bg-slate-50/60 px-6 py-5">
            <h3 className="text-sm font-semibold text-slate-900">
              Top recommendations
            </h3>
            <ol className="mt-2 grid gap-2 sm:grid-cols-2">
              {result.topRecommendations.map((rec, i) => (
                <li
                  key={i}
                  className="flex items-start gap-2 text-sm text-slate-700"
                >
                  <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-600 text-[11px] font-semibold text-white">
                    {i + 1}
                  </span>
                  <span>{rec}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </section>

      <section className="grid gap-5 lg:grid-cols-2">
        {result.criteria.map((c) => (
          <CriterionCard key={c.key} criterion={c} icon={ICONS[c.key]} />
        ))}
      </section>

      <SignalsPanel result={result} />

      <p className="text-center text-xs text-slate-400">
        Fetched {new Date(result.fetchedAt).toLocaleString()} · Scoring is heuristic
        and informational, not regulatory advice.
      </p>
    </div>
  );
}

function verdictFor(score: number): { label: string; color: string } {
  if (score >= 85) return { label: "AI-ready", color: "#10b981" };
  if (score >= 70) return { label: "Mostly ready", color: "#3479fb" };
  if (score >= 55) return { label: "Needs work", color: "#f59e0b" };
  return { label: "Not AI-ready", color: "#ef4444" };
}
