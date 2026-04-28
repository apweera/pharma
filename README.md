# Pharma AEO Scanner

A Next.js app that scores how well a pharma brand website is structured for **AI-agent discovery**. Paste a URL, and the app fetches the page, extracts structural + regulatory signals, then uses the OpenAI API to grade the page on four criteria:

1. **Semantic clarity** — heading hierarchy, descriptive titles/meta, plain-language explanations
2. **Schema markup** — JSON-LD / microdata coverage (`Drug`, `MedicalCondition`, `FAQPage`, `MedicalWebPage`, etc.)
3. **Clinical claim visibility** — efficacy claims with trial context (n=, endpoint, p-value, ClinicalTrials.gov links)
4. **Safety information prominence** — Important Safety Information (ISI), Boxed Warning, Medication Guide, Prescribing Information access

Results render in a clean dashboard with an overall score, grade, executive summary, top recommendations, per-criterion breakdowns (strengths, weaknesses, evidence), and a raw page-signals snapshot.

## Stack

- Next.js 14 (App Router) + TypeScript
- Tailwind CSS for styling
- `cheerio` for server-side HTML parsing
- `openai` SDK with structured JSON output
- `@anthropic-ai/sdk` (Claude) as a fallback provider
- Built-in deterministic heuristic scorer as the final safety-net (no API key needed)

## Fallback chain

The app tries providers in order and uses the first one that works:

1. **OpenAI** (if `OPENAI_API_KEY` is set and has credit)
2. **Claude / Anthropic** (if `ANTHROPIC_API_KEY` is set and has credit)
3. **Built-in heuristic scorer** — pure rule-based scoring on the extracted signals. Works with zero API keys and zero credit.

If OpenAI returns a quota / billing / 401 error, the app silently falls back to Claude. If both fail (or neither is configured), it falls back to the heuristic scorer and surfaces a small "Heuristic fallback" badge plus an explanation in the dashboard. So even if you have **no API credit at all**, you still get a usable scored result.

You can change the order via `LLM_PROVIDER_ORDER` (e.g. `anthropic,openai` to prefer Claude).

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Configure your API keys (optional)

Copy the example env file and fill in whatever you have:

```bash
cp .env.local.example .env.local
```

```env
OPENAI_API_KEY=sk-...                # primary
ANTHROPIC_API_KEY=sk-ant-...         # fallback if OpenAI is out of credit
# Optional: OPENAI_MODEL=gpt-4o-mini
# Optional: ANTHROPIC_MODEL=claude-3-5-haiku-latest
# Optional: LLM_PROVIDER_ORDER=openai,anthropic
```

You can leave both blank — the app will still produce results using the built-in heuristic scorer. With OpenAI configured, default model is `gpt-4o-mini` (fast + cheap). With Anthropic, default is `claude-3-5-haiku-latest`.

### 3. Run the dev server

```bash
npm run dev
```

Open http://localhost:3000.

### 4. Production build

```bash
npm run build
npm run start
```

## How it works

1. **Fetch** — `lib/fetchPage.ts` GETs the URL with a real User-Agent and a 20s timeout.
2. **Extract** — `cheerio` parses the HTML and pulls out:
   - title, meta description, canonical, lang
   - all H1–H4 headings
   - every `application/ld+json` block (parsed)
   - microdata `itemtype` and RDFa `typeof` values
   - meta tags including OpenGraph/Twitter
   - internal vs external link counts
   - `<img>` alt-text coverage
   - regex-based detection of pharma-specific copy: "Important Safety Information", "Boxed Warning", "Medication Guide", "Prescribing Information"
3. **Score** — `lib/runAnalysis.ts` orchestrates the provider fallback chain. Whichever provider runs (`lib/analyze.ts` for OpenAI, `lib/anthropic.ts` for Claude, `lib/heuristicScore.ts` for the deterministic fallback), the result is normalized to the same shape. LLM providers receive the structured signals + a 12k-char text excerpt with a domain-expert system prompt and a strict JSON schema; the heuristic scorer uses only the deterministic signals.
4. **Render** — The dashboard composes a ring chart, score bars, expandable detail cards, the raw signals panel, and a small "Scored by …" badge so you always know which provider produced the result.

## Project layout

```
app/
  api/analyze/route.ts   # POST { url } -> AnalysisResult
  layout.tsx
  page.tsx               # Main UI: form + dashboard
  globals.css
components/
  URLForm.tsx
  Dashboard.tsx
  CriterionCard.tsx
  ScoreRing.tsx
  SignalsPanel.tsx
  ProviderBadge.tsx      # Shows which scorer produced the result
lib/
  fetchPage.ts           # HTML fetch + cheerio extraction
  analyze.ts             # Shared types + OpenAI provider + result helpers
  anthropic.ts           # Claude provider
  heuristicScore.ts      # Deterministic, no-API fallback scorer
  runAnalysis.ts         # Orchestrates the OpenAI -> Claude -> heuristic chain
```

## Notes & limitations

- The scanner only sees server-rendered HTML. Single-page apps that hydrate critical content client-side (and don't use SSR) may appear under-scored — which is _exactly_ how AI agents see them too, so the score is still meaningful.
- Some pharma brand sites block bots. If you hit a 4xx, try the unbranded site, an info page, or run from an environment with a different egress IP.
- This is **heuristic, informational scoring**. It is not regulatory advice and does not replace MLR review.

## License

MIT
