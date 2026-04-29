import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "How it works · Pharma AEO Scanner",
  description:
    "How the Pharma AEO Scanner fetches a page, extracts signals, scores it with an LLM, and renders the dashboard — plus the tech stack behind it.",
};

const PIPELINE_STEPS: PipelineStep[] = [
  {
    n: 1,
    title: "Fetch",
    icon: <FetchIcon />,
    body: (
      <>
        The server GETs the URL with a real browser User-Agent and a 20-second
        timeout. Redirects are followed automatically so the final canonical
        URL is what we score against.
      </>
    ),
    bullets: [
      "Server-side fetch (so external CORS isn't a problem)",
      "Follows redirects to the final URL",
      "Realistic User-Agent so most pharma CDNs respond",
    ],
  },
  {
    n: 2,
    title: "Extract",
    icon: <ExtractIcon />,
    body: (
      <>
        <span className="font-mono text-[0.85em] text-slate-700">cheerio</span>{" "}
        parses the HTML and pulls out everything an AI agent would look at to
        understand and trust the page. Every signal is captured deterministically
        before any LLM is invoked.
      </>
    ),
    bullets: [
      "Title, meta description, canonical, lang attribute",
      "All H1–H4 headings (used for structural depth)",
      "Every <code>application/ld+json</code> block, parsed",
      "Microdata <code>itemtype</code> and RDFa <code>typeof</code> values",
      "OpenGraph + Twitter meta tags",
      "Internal vs external link counts",
      "<code>&lt;img&gt;</code> alt-text coverage",
      "Pharma copy detection: ISI, Boxed Warning, Medication Guide, Prescribing Information",
    ],
  },
  {
    n: 3,
    title: "Score",
    icon: <ScoreIcon />,
    body: (
      <>
        A provider fallback chain decides who scores the page. Whichever runs,
        the result is normalized to the same shape so the dashboard always
        renders consistently.
      </>
    ),
    bullets: [
      "Try OpenAI (gpt-4o-mini by default) with a strict JSON schema",
      "If unavailable or out of credit, try Claude (Anthropic)",
      "If both fail, fall back to a deterministic heuristic scorer that runs entirely on the extracted signals — no API key required",
      "LLM providers receive structured signals + a 12k-char text excerpt with a domain-expert system prompt",
    ],
  },
  {
    n: 4,
    title: "Render",
    icon: <RenderIcon />,
    body: (
      <>
        The dashboard composes the result into something a brand marketer can
        actually act on — overall grade, executive summary, top recommendations,
        per-criterion breakdowns, and a transparency panel of the raw signals.
      </>
    ),
    bullets: [
      "Animated SVG ring chart for the overall score",
      "Four expandable criterion cards with strengths, weaknesses, recommendations, and verbatim evidence",
      "Raw signals snapshot panel for transparency",
      "“Scored by …” badge so you always know which provider produced the result",
    ],
  },
];

const TECH = [
  {
    group: "Framework",
    items: [
      { name: "Next.js 14", role: "App Router, server functions, API routes" },
      { name: "TypeScript", role: "Strict mode across app, components, and lib" },
      { name: "React 18", role: "Server + client components" },
    ],
  },
  {
    group: "UI",
    items: [
      { name: "Tailwind CSS", role: "Utility-first styling and design tokens" },
      { name: "Custom SVG", role: "Animated score ring and iconography" },
    ],
  },
  {
    group: "Data extraction",
    items: [
      {
        name: "cheerio",
        role: "Server-side HTML parsing (jQuery-like API on top of parse5)",
      },
      {
        name: "Native fetch",
        role: "Node 18+ built-in fetch with AbortController for timeouts",
      },
    ],
  },
  {
    group: "AI scoring",
    items: [
      {
        name: "OpenAI SDK",
        role: "Primary scorer, structured JSON output",
      },
      {
        name: "Anthropic SDK (Claude)",
        role: "Fallback scorer when OpenAI is unavailable",
      },
      {
        name: "Built-in heuristic engine",
        role: "Deterministic, no-API safety-net using regex on the extracted signals (n=, p<, NCT IDs, ISI position, schema types, etc.)",
      },
    ],
  },
];

export default function HowItWorksPage() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-10 px-4 py-10 sm:px-6 lg:px-8">
      <header className="flex flex-col gap-3">
        <h1 className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
          How it works
        </h1>
        <p className="max-w-3xl text-sm text-slate-600 sm:text-base">
          A short walk-through of what happens between pasting a URL and seeing
          a score, plus the tech stack behind it.
        </p>
      </header>

      <section aria-labelledby="pipeline">
        <h2
          id="pipeline"
          className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-700"
        >
          The pipeline
        </h2>
        <div className="mt-4 grid gap-5 lg:grid-cols-2">
          {PIPELINE_STEPS.map((step) => (
            <PipelineCard key={step.n} step={step} />
          ))}
        </div>
      </section>

      <section aria-labelledby="stack" className="card p-6 sm:p-8">
        <h2
          id="stack"
          className="text-xs font-semibold uppercase tracking-[0.18em] text-brand-700"
        >
          Tech stack
        </h2>
        <p className="mt-2 max-w-2xl text-sm text-slate-600">
          Everything runs on the server except the dashboard interactivity. No
          third-party tracking, no client-side AI calls, and no API keys exposed
          to the browser.
        </p>
        <div className="mt-6 grid gap-6 sm:grid-cols-2">
          {TECH.map((group) => (
            <div key={group.group}>
              <h3 className="text-sm font-semibold text-slate-900">
                {group.group}
              </h3>
              <ul className="mt-2 space-y-2">
                {group.items.map((item) => (
                  <li
                    key={item.name}
                    className="rounded-xl border border-slate-200 bg-white px-4 py-3"
                  >
                    <div className="text-sm font-medium text-slate-900">
                      {item.name}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-600">
                      {item.role}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <section
        aria-labelledby="notes"
        className="card border-amber-200/60 bg-amber-50/60 p-6 sm:p-8"
      >
        <h2
          id="notes"
          className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-800"
        >
          Notes &amp; limitations
        </h2>
        <ul className="mt-3 space-y-2 text-sm text-amber-900/90">
          <li className="flex gap-2">
            <Dot />
            <span>
              The scanner only sees server-rendered HTML. Single-page apps that
              hydrate critical content client-side (and don't use SSR) may
              appear under-scored — which is exactly how AI agents see them
              too, so the score is still meaningful.
            </span>
          </li>
          <li className="flex gap-2">
            <Dot />
            <span>
              Some pharma brand sites block automated traffic. If you hit a 4xx,
              try the unbranded site, an information page, or run from a
              different network.
            </span>
          </li>
          <li className="flex gap-2">
            <Dot />
            <span>
              This is heuristic, informational scoring. It is not regulatory
              advice and does not replace MLR review.
            </span>
          </li>
        </ul>
      </section>

      <div className="flex justify-center">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700"
        >
          Try the scanner
          <svg
            className="h-4 w-4"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            aria-hidden
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M9 5l7 7-7 7"
            />
          </svg>
        </Link>
      </div>

      <footer className="mt-auto pt-2 text-center text-xs text-slate-400">
        Built with Next.js + OpenAI · Heuristic scoring for informational use only.
      </footer>
    </main>
  );
}

interface PipelineStep {
  n: number;
  title: string;
  icon: React.ReactNode;
  body: React.ReactNode;
  bullets: string[];
}

function PipelineCard({ step }: { step: PipelineStep }) {
  return (
    <article className="card p-6">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
          {step.icon}
        </div>
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-400">
            Step {step.n}
          </div>
          <h3 className="text-lg font-semibold text-slate-900 leading-tight">
            {step.title}
          </h3>
        </div>
      </div>
      <p className="mt-4 text-sm leading-relaxed text-slate-600">{step.body}</p>
      <ul className="mt-4 space-y-1.5">
        {step.bullets.map((b, i) => (
          <li key={i} className="flex gap-2 text-sm text-slate-700">
            <Dot />
            <span dangerouslySetInnerHTML={{ __html: b }} />
          </li>
        ))}
      </ul>
    </article>
  );
}

function Dot() {
  return (
    <span
      aria-hidden
      className="mt-1.5 inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500"
    />
  );
}

function FetchIcon() {
  return (
    <svg
      className="h-5 w-5"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      aria-hidden
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.8}
        d="M3 12a9 9 0 1018 0 9 9 0 00-18 0zm0 0h18M12 3a13.5 13.5 0 010 18M12 3a13.5 13.5 0 000 18"
      />
    </svg>
  );
}

function ExtractIcon() {
  return (
    <svg
      className="h-5 w-5"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      aria-hidden
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.8}
        d="M4 6h16M4 12h10M4 18h7M16 14l4 4m0 0l-4 4m4-4H10"
      />
    </svg>
  );
}

function ScoreIcon() {
  return (
    <svg
      className="h-5 w-5"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      aria-hidden
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.8}
        d="M9 17l3-3 3 3M12 3v11M5 21h14a2 2 0 002-2v-6a2 2 0 00-2-2h-2"
      />
    </svg>
  );
}

function RenderIcon() {
  return (
    <svg
      className="h-5 w-5"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      aria-hidden
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={1.8}
        d="M4 5a2 2 0 012-2h12a2 2 0 012 2v3H4V5zm0 5h16v9a2 2 0 01-2 2H6a2 2 0 01-2-2v-9zm4 4h4m-4 3h7"
      />
    </svg>
  );
}
