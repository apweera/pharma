import OpenAI from "openai";
import type { PageSnapshot } from "./fetchPage";

export type CriterionKey =
  | "semanticClarity"
  | "schemaMarkup"
  | "clinicalClaims"
  | "safetyInformation";

export type Provider = "openai" | "anthropic" | "heuristic";

export interface CriterionScore {
  key: CriterionKey;
  label: string;
  score: number; // 0-100
  grade: "A" | "B" | "C" | "D" | "F";
  summary: string;
  strengths: string[];
  weaknesses: string[];
  recommendations: string[];
  evidence: string[];
}

export interface AnalysisResult {
  url: string;
  finalUrl: string;
  fetchedAt: string;
  overallScore: number;
  overallGrade: "A" | "B" | "C" | "D" | "F";
  headline: string;
  executiveSummary: string;
  topRecommendations: string[];
  criteria: CriterionScore[];
  provider: Provider;
  providerNote?: string;
  fallbacksTried?: { provider: Provider; error: string }[];
  signals: {
    title: string;
    metaDescription: string;
    canonical: string;
    lang: string;
    headingCount: number;
    jsonLdCount: number;
    microdataCount: number;
    metaTagCount: number;
    internalLinks: number;
    externalLinks: number;
    imageAltCoverage: number;
    hasIsiSection: boolean;
    hasBlackBoxWarning: boolean;
    hasMedicationGuide: boolean;
    hasPrescribingInfoLink: boolean;
    bytes: number;
  };
}

export const SYSTEM_PROMPT = `You are an expert reviewer of pharmaceutical brand websites with deep knowledge of:
- Answer Engine Optimization (AEO) and how AI agents (ChatGPT, Perplexity, Gemini, Claude) crawl, parse, and cite pages
- FDA regulations on prescription drug promotion (21 CFR 202.1), fair balance, and risk disclosure
- Schema.org and JSON-LD structured data (Drug, MedicalCondition, FAQPage, MedicalIndication, MedicalContraindication, MedicalWebPage, Organization)
- Clinical trial reporting conventions and how clinical claims should be substantiated and contextualized
- Medical Legal Regulatory (MLR) review and how Important Safety Information (ISI), Boxed Warnings, Medication Guides, and Prescribing Information are typically presented

You will receive structured signals extracted from a pharma brand page plus a text excerpt. Score the page on four criteria for AI-agent discoverability and trustworthiness. Be calibrated and critical: a typical brand.com homepage that lacks JSON-LD or has buried ISI should not score above 70.

Return ONLY valid JSON matching the requested schema. No prose, no markdown.`;

export const SCHEMA_INSTRUCTIONS = `Return JSON of the form:
{
  "overallHeadline": string (one short sentence verdict),
  "executiveSummary": string (2-3 sentences for a brand marketer),
  "topRecommendations": string[] (3-5 highest-leverage fixes, each one specific and actionable),
  "criteria": [
    {
      "key": "semanticClarity" | "schemaMarkup" | "clinicalClaims" | "safetyInformation",
      "score": integer 0-100,
      "summary": string (1-2 sentences),
      "strengths": string[] (1-4 items),
      "weaknesses": string[] (1-4 items),
      "recommendations": string[] (2-4 items, each specific to this criterion),
      "evidence": string[] (1-3 short verbatim or near-verbatim quotes / signals from the page that justify the score)
    }
  ]
}

Score rubric per criterion (0-100):
- 90-100: Exemplary — AI agents can extract precise, well-structured answers with full context
- 75-89: Strong — Mostly clear and structured with minor gaps
- 60-74: Adequate — Usable but missing important signals
- 40-59: Weak — AI agents will struggle to produce accurate citations
- 0-39: Poor / missing

Criteria definitions:
- semanticClarity: Heading hierarchy (single H1, logical H2/H3), descriptive title and meta description, plain-language indication and mechanism explanations, no walls of text, lang attribute set, canonical present.
- schemaMarkup: Presence and quality of JSON-LD / microdata. Reward Drug, MedicalCondition, FAQPage, MedicalWebPage, Organization, BreadcrumbList. Penalize missing or empty structured data.
- clinicalClaims: Are efficacy/clinical claims surfaced with study context (trial name, n=, endpoint, p-value or effect size), and are they distinguishable from marketing copy. Reward citations to publications or ClinicalTrials.gov.
- safetyInformation: Is Important Safety Information clearly labeled, near the top OR persistently visible, with Boxed Warning if applicable, Medication Guide and Prescribing Information links plainly accessible. Penalize ISI buried in footer-only or hidden behind tabs.`;

export const CRITERION_LABELS: Record<CriterionKey, string> = {
  semanticClarity: "Semantic Clarity",
  schemaMarkup: "Schema Markup",
  clinicalClaims: "Clinical Claim Visibility",
  safetyInformation: "Safety Information Prominence",
};

export const CRITERION_ORDER: CriterionKey[] = [
  "semanticClarity",
  "schemaMarkup",
  "clinicalClaims",
  "safetyInformation",
];

export async function analyzeWithOpenAI(
  snapshot: PageSnapshot,
): Promise<AnalysisResult> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is not set");
  }

  const client = new OpenAI({ apiKey });
  const model = process.env.OPENAI_MODEL || "gpt-4o-mini";

  const userPayload = buildUserPayload(snapshot);

  const completion = await client.chat.completions.create({
    model,
    temperature: 0.2,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      {
        role: "user",
        content: `${SCHEMA_INSTRUCTIONS}\n\n--- PAGE SIGNALS ---\n${userPayload}`,
      },
    ],
  });

  const raw = completion.choices[0]?.message?.content || "{}";
  return assembleResult(snapshot, safeJson(raw), "openai");
}

export function assembleResult(
  snapshot: PageSnapshot,
  parsed: Record<string, unknown>,
  provider: Provider,
  providerNote?: string,
): AnalysisResult {
  const criteria = normalizeCriteria(parsed.criteria);
  const overallScore = Math.round(
    criteria.reduce((s, c) => s + c.score, 0) / criteria.length,
  );

  return {
    url: snapshot.url,
    finalUrl: snapshot.finalUrl,
    fetchedAt: snapshot.fetchedAt,
    overallScore,
    overallGrade: gradeFor(overallScore),
    headline:
      typeof parsed.overallHeadline === "string" && parsed.overallHeadline
        ? parsed.overallHeadline
        : "AI-agent discoverability assessment complete.",
    executiveSummary:
      typeof parsed.executiveSummary === "string"
        ? parsed.executiveSummary
        : "",
    topRecommendations: Array.isArray(parsed.topRecommendations)
      ? parsed.topRecommendations.filter(
          (s: unknown): s is string => typeof s === "string" && s.length > 0,
        )
      : [],
    criteria,
    provider,
    providerNote,
    signals: buildSignals(snapshot),
  };
}

export function buildSignals(snapshot: PageSnapshot): AnalysisResult["signals"] {
  return {
    title: snapshot.title,
    metaDescription: snapshot.metaDescription,
    canonical: snapshot.canonical,
    lang: snapshot.lang,
    headingCount: snapshot.headings.length,
    jsonLdCount: snapshot.jsonLdBlocks.length,
    microdataCount: snapshot.microdataItemTypes.length,
    metaTagCount: snapshot.metaTags.length,
    internalLinks: snapshot.links.internal,
    externalLinks: snapshot.links.external,
    imageAltCoverage:
      snapshot.imageAltCoverage.total === 0
        ? 1
        : snapshot.imageAltCoverage.withAlt /
          snapshot.imageAltCoverage.total,
    hasIsiSection: snapshot.hasIsiSection,
    hasBlackBoxWarning: snapshot.hasBlackBoxWarning,
    hasMedicationGuide: snapshot.hasMedicationGuide,
    hasPrescribingInfoLink: snapshot.hasPrescribingInfoLink,
    bytes: snapshot.htmlBytes,
  };
}

export function buildUserPayload(s: PageSnapshot): string {
  const headingsSummary = s.headings
    .slice(0, 40)
    .map((h) => `${h.tag.toUpperCase()}: ${truncate(h.text, 140)}`)
    .join("\n");

  const jsonLdSummary = s.jsonLdBlocks
    .slice(0, 8)
    .map((block, i) => `JSON-LD #${i + 1}: ${truncate(JSON.stringify(block), 1200)}`)
    .join("\n");

  const metaSummary = s.metaTags
    .filter((m) =>
      /^(description|keywords|robots|og:|twitter:|article:|application-name)/i.test(
        m.name,
      ),
    )
    .slice(0, 25)
    .map((m) => `${m.name}: ${truncate(m.content, 200)}`)
    .join("\n");

  return [
    `URL: ${s.url}`,
    `Final URL: ${s.finalUrl}`,
    `HTTP Status: ${s.status}`,
    `Title: ${s.title || "(missing)"}`,
    `Meta Description: ${s.metaDescription || "(missing)"}`,
    `Canonical: ${s.canonical || "(missing)"}`,
    `Lang: ${s.lang || "(missing)"}`,
    `HTML Size (bytes): ${s.htmlBytes}`,
    `Visible Text Size (bytes): ${s.textBytes}`,
    `Internal Links: ${s.links.internal} | External Links: ${s.links.external}`,
    `Images: ${s.imageAltCoverage.total} (with alt: ${s.imageAltCoverage.withAlt})`,
    `JSON-LD Blocks: ${s.jsonLdBlocks.length}`,
    `Microdata itemtypes: ${s.microdataItemTypes.slice(0, 10).join(", ") || "(none)"}`,
    `Pharma Heuristics:`,
    `  - Has ISI section text:        ${s.hasIsiSection}`,
    `  - Has Boxed Warning text:      ${s.hasBlackBoxWarning}`,
    `  - Has Medication Guide text:   ${s.hasMedicationGuide}`,
    `  - Has Prescribing Info link:   ${s.hasPrescribingInfoLink}`,
    ``,
    `--- HEADINGS (truncated) ---`,
    headingsSummary || "(none detected)",
    ``,
    `--- META (truncated) ---`,
    metaSummary || "(none detected)",
    ``,
    `--- JSON-LD (truncated) ---`,
    jsonLdSummary || "(none detected)",
    ``,
    `--- VISIBLE TEXT EXCERPT (truncated to ~12k chars) ---`,
    truncate(s.fullText, 12_000),
  ].join("\n");
}

interface RawCriterion {
  key?: unknown;
  score?: unknown;
  summary?: unknown;
  strengths?: unknown;
  weaknesses?: unknown;
  recommendations?: unknown;
  evidence?: unknown;
}

export function normalizeCriteria(input: unknown): CriterionScore[] {
  const arr = Array.isArray(input) ? (input as RawCriterion[]) : [];
  const byKey = new Map<CriterionKey, RawCriterion>();
  for (const item of arr) {
    if (
      item &&
      typeof item.key === "string" &&
      CRITERION_ORDER.includes(item.key as CriterionKey)
    ) {
      byKey.set(item.key as CriterionKey, item);
    }
  }

  return CRITERION_ORDER.map<CriterionScore>((key) => {
    const c = byKey.get(key) || {};
    const scoreNum =
      typeof c.score === "number"
        ? c.score
        : typeof c.score === "string"
          ? parseFloat(c.score)
          : 0;
    const score = clamp(Math.round(Number.isFinite(scoreNum) ? scoreNum : 0), 0, 100);
    return {
      key,
      label: CRITERION_LABELS[key],
      score,
      grade: gradeFor(score),
      summary: typeof c.summary === "string" ? c.summary : "",
      strengths: stringArray(c.strengths),
      weaknesses: stringArray(c.weaknesses),
      recommendations: stringArray(c.recommendations),
      evidence: stringArray(c.evidence),
    };
  });
}

export function safeJson(raw: string): Record<string, unknown> {
  try {
    return JSON.parse(raw);
  } catch {
    const start = raw.indexOf("{");
    const end = raw.lastIndexOf("}");
    if (start !== -1 && end !== -1 && end > start) {
      try {
        return JSON.parse(raw.slice(start, end + 1));
      } catch {
        return {};
      }
    }
    return {};
  }
}

function stringArray(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return v.filter((x): x is string => typeof x === "string" && x.trim().length > 0);
}

export function clamp(n: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, n));
}

export function truncate(s: string, max: number): string {
  if (s.length <= max) return s;
  return s.slice(0, max) + "…";
}

export function gradeFor(score: number): "A" | "B" | "C" | "D" | "F" {
  if (score >= 90) return "A";
  if (score >= 80) return "B";
  if (score >= 70) return "C";
  if (score >= 60) return "D";
  return "F";
}
