import type { AnalysisResult } from "@/lib/analyze";

export function SignalsPanel({ result }: { result: AnalysisResult }) {
  const s = result.signals;

  const rows: { label: string; value: React.ReactNode; ok?: boolean }[] = [
    { label: "Title tag", value: s.title || "(missing)", ok: !!s.title },
    {
      label: "Meta description",
      value: s.metaDescription || "(missing)",
      ok: !!s.metaDescription,
    },
    {
      label: "Canonical URL",
      value: s.canonical || "(missing)",
      ok: !!s.canonical,
    },
    { label: "Lang attribute", value: s.lang || "(missing)", ok: !!s.lang },
    {
      label: "Headings detected",
      value: s.headingCount,
      ok: s.headingCount >= 3,
    },
    {
      label: "JSON-LD blocks",
      value: s.jsonLdCount,
      ok: s.jsonLdCount >= 1,
    },
    {
      label: "Microdata itemtypes",
      value: s.microdataCount,
      ok: s.microdataCount >= 1 || s.jsonLdCount >= 1,
    },
    {
      label: "Internal / external links",
      value: `${s.internalLinks} / ${s.externalLinks}`,
    },
    {
      label: "Image alt coverage",
      value: `${Math.round(s.imageAltCoverage * 100)}%`,
      ok: s.imageAltCoverage >= 0.8,
    },
    {
      label: "Mentions Important Safety Info",
      value: s.hasIsiSection ? "Yes" : "No",
      ok: s.hasIsiSection,
    },
    {
      label: "Mentions Boxed Warning",
      value: s.hasBlackBoxWarning ? "Yes" : "No",
    },
    {
      label: "Mentions Medication Guide",
      value: s.hasMedicationGuide ? "Yes" : "No",
    },
    {
      label: "Mentions Prescribing Info",
      value: s.hasPrescribingInfoLink ? "Yes" : "No",
      ok: s.hasPrescribingInfoLink,
    },
    {
      label: "Page weight (HTML)",
      value: `${(s.bytes / 1024).toFixed(1)} KB`,
    },
  ];

  return (
    <div className="card p-5">
      <h3 className="text-base font-semibold text-slate-900">
        Page signals snapshot
      </h3>
      <p className="mt-1 text-xs text-slate-500">
        Raw, deterministic signals extracted from the page before AI scoring.
      </p>
      <dl className="mt-4 grid gap-x-6 gap-y-2 sm:grid-cols-2">
        {rows.map((r, i) => (
          <div
            key={i}
            className="flex items-start justify-between gap-3 border-b border-slate-100 py-2 last:border-b-0"
          >
            <dt className="text-xs uppercase tracking-wider text-slate-500">
              {r.label}
            </dt>
            <dd
              className={`text-right text-sm font-medium ${
                r.ok === undefined
                  ? "text-slate-700"
                  : r.ok
                    ? "text-emerald-700"
                    : "text-rose-700"
              }`}
            >
              <span className="line-clamp-1 max-w-[16rem] break-all">
                {r.value === "" ? "—" : r.value}
              </span>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
