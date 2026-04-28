"use client";

import { useState } from "react";
import { URLForm } from "@/components/URLForm";
import { Dashboard } from "@/components/Dashboard";
import type { AnalysisResult } from "@/lib/analyze";

export default function Home() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [analyzedUrl, setAnalyzedUrl] = useState<string | null>(null);

  async function analyze(url: string) {
    setLoading(true);
    setError(null);
    setResult(null);
    setAnalyzedUrl(url);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || `Request failed (${res.status})`);
      }
      setResult(data as AnalysisResult);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Unexpected error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-6xl flex-col gap-8 px-4 py-10 sm:px-6 lg:px-8">
      <header className="flex flex-col gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-brand-700">
          <span className="inline-block h-2 w-2 rounded-full bg-brand-500" />
          Pharma AEO Scanner
        </div>
        <h1 className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
          Is your brand site ready for AI agents?
        </h1>
        <p className="max-w-2xl text-sm text-slate-600 sm:text-base">
          Paste a pharma brand URL. We fetch the page, extract structural and
          regulatory signals, and use OpenAI to score how well it's set up for
          AI-agent discovery — semantic clarity, schema markup, clinical claim
          visibility, and safety information prominence.
        </p>
      </header>

      <URLForm onSubmit={analyze} loading={loading} />

      {loading && <LoadingState url={analyzedUrl} />}

      {error && (
        <div
          role="alert"
          className="card border-rose-200 bg-rose-50/80 p-5 text-sm text-rose-800"
        >
          <div className="font-semibold">Couldn't analyze that URL.</div>
          <div className="mt-1">{error}</div>
        </div>
      )}

      {result && !loading && <Dashboard result={result} />}

      {!result && !loading && !error && <EmptyState />}

      <footer className="mt-auto pt-8 text-center text-xs text-slate-400">
        Built with Next.js + OpenAI · Heuristic scoring for informational use only.
      </footer>
    </main>
  );
}

function LoadingState({ url }: { url: string | null }) {
  return (
    <div className="card overflow-hidden p-5">
      <div className="flex items-center gap-3">
        <div className="h-9 w-9 animate-pulse rounded-full bg-brand-100" />
        <div className="flex-1">
          <div className="text-sm font-medium text-slate-800">
            Analyzing {url ? new URL(/^https?:\/\//.test(url) ? url : `https://${url}`).hostname : "page"}…
          </div>
          <div className="text-xs text-slate-500">
            Fetching HTML, extracting signals, scoring with OpenAI.
          </div>
        </div>
      </div>
      <div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100">
        <div className="progress-stripe h-full w-full" />
      </div>
      <ul className="mt-4 grid gap-2 text-xs text-slate-500 sm:grid-cols-3">
        <li className="rounded-lg border border-slate-200 bg-white px-3 py-2">
          1. Fetching page HTML
        </li>
        <li className="rounded-lg border border-slate-200 bg-white px-3 py-2">
          2. Extracting headings, schema, ISI signals
        </li>
        <li className="rounded-lg border border-slate-200 bg-white px-3 py-2">
          3. Scoring with OpenAI
        </li>
      </ul>
    </div>
  );
}

function EmptyState() {
  const items = [
    {
      title: "Semantic clarity",
      desc: "Clean heading hierarchy, descriptive titles, plain-language indication.",
    },
    {
      title: "Schema markup",
      desc: "JSON-LD: Drug, MedicalCondition, FAQPage, MedicalWebPage.",
    },
    {
      title: "Clinical claim visibility",
      desc: "Trial context (n=, endpoint, p-value) tied to each efficacy claim.",
    },
    {
      title: "Safety information prominence",
      desc: "ISI, Boxed Warning, Med Guide, and PI clearly accessible.",
    },
  ];
  return (
    <section className="card p-6">
      <h2 className="text-base font-semibold text-slate-900">
        What we score
      </h2>
      <p className="mt-1 text-sm text-slate-600">
        Each criterion is scored 0–100 with strengths, weaknesses, and concrete
        recommendations. Together they roll up to an overall AI-readiness grade.
      </p>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        {items.map((it) => (
          <div
            key={it.title}
            className="rounded-xl border border-slate-200 bg-white p-4"
          >
            <div className="text-sm font-semibold text-slate-900">
              {it.title}
            </div>
            <div className="mt-1 text-sm text-slate-600">{it.desc}</div>
          </div>
        ))}
      </div>
    </section>
  );
}
