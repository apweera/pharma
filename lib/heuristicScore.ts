import type { PageSnapshot } from "./fetchPage";
import {
  AnalysisResult,
  CriterionKey,
  assembleResult,
  clamp,
} from "./analyze";

/**
 * Pure deterministic scorer that runs on the extracted signals.
 * Used as a final fallback when no LLM provider is available
 * (e.g. when both OpenAI and Anthropic API calls fail).
 *
 * Quality is lower than LLM-based scoring (no nuanced commentary)
 * but it always works with zero API credit and zero network calls.
 */
export function analyzeHeuristic(
  snapshot: PageSnapshot,
  providerNote = "Used built-in heuristic scorer (no LLM credit available).",
): AnalysisResult {
  const semantic = scoreSemantic(snapshot);
  const schema = scoreSchema(snapshot);
  const clinical = scoreClinical(snapshot);
  const safety = scoreSafety(snapshot);

  const criteria: Array<{ key: CriterionKey } & ReturnType<typeof scoreSemantic>> = [
    { key: "semanticClarity", ...semantic },
    { key: "schemaMarkup", ...schema },
    { key: "clinicalClaims", ...clinical },
    { key: "safetyInformation", ...safety },
  ];

  const overall = Math.round(
    criteria.reduce((s, c) => s + c.score, 0) / criteria.length,
  );

  const top = collectTopRecommendations(criteria);
  const headline = headlineFor(overall);
  const summary = summaryFor(snapshot, overall);

  return assembleResult(
    snapshot,
    {
      overallHeadline: headline,
      executiveSummary: summary,
      topRecommendations: top,
      criteria,
    },
    "heuristic",
    providerNote,
  );
}

interface SubScore {
  score: number;
  summary: string;
  strengths: string[];
  weaknesses: string[];
  recommendations: string[];
  evidence: string[];
}

function scoreSemantic(s: PageSnapshot): SubScore {
  let score = 0;
  const strengths: string[] = [];
  const weaknesses: string[] = [];
  const recommendations: string[] = [];
  const evidence: string[] = [];

  if (s.title) {
    score += 12;
    if (s.title.length >= 20 && s.title.length <= 65) {
      score += 6;
      strengths.push(`Descriptive <title> tag (${s.title.length} chars).`);
    } else {
      weaknesses.push(
        s.title.length < 20
          ? "Title is too short to be descriptive."
          : "Title exceeds ~65 chars and may be truncated in SERPs.",
      );
      recommendations.push("Tighten the <title> to 30–60 characters.");
    }
    evidence.push(`<title>: ${s.title}`);
  } else {
    weaknesses.push("Missing <title> tag.");
    recommendations.push("Add a descriptive <title> tag.");
  }

  if (s.metaDescription) {
    score += 10;
    if (s.metaDescription.length >= 70 && s.metaDescription.length <= 165) {
      score += 5;
      strengths.push("Meta description is well-sized.");
    } else {
      recommendations.push(
        "Aim for a 70–160 character meta description that summarizes the indication.",
      );
    }
    evidence.push(`meta description: ${s.metaDescription.slice(0, 180)}`);
  } else {
    weaknesses.push("Missing meta description.");
    recommendations.push("Add a meta description.");
  }

  if (s.canonical) {
    score += 8;
    strengths.push("Canonical URL declared.");
  } else {
    weaknesses.push("No canonical URL declared.");
    recommendations.push("Add <link rel=\"canonical\"> to dedupe variants.");
  }

  if (s.lang) {
    score += 5;
  } else {
    weaknesses.push("<html> is missing a lang attribute.");
    recommendations.push("Add lang=\"en-US\" (or appropriate locale) on <html>.");
  }

  const h1Count = s.headings.filter((h) => h.tag === "h1").length;
  if (h1Count === 1) {
    score += 12;
    strengths.push("Exactly one H1 — clear primary topic.");
  } else if (h1Count === 0) {
    weaknesses.push("No H1 found — primary topic isn't declared.");
    recommendations.push("Add a single, descriptive H1.");
  } else {
    score += 4;
    weaknesses.push(`${h1Count} H1s found — split into one H1 per page.`);
    recommendations.push("Consolidate to a single H1; demote others to H2/H3.");
  }

  if (s.headings.length >= 6) {
    score += 12;
    strengths.push(
      `${s.headings.length} headings — good structural depth for AI extraction.`,
    );
  } else if (s.headings.length >= 3) {
    score += 7;
  } else {
    weaknesses.push("Very few headings — page lacks structural cues.");
    recommendations.push("Use H2/H3 to label indication, mechanism, dosing, and safety sections.");
  }

  const altRatio =
    s.imageAltCoverage.total === 0
      ? 1
      : s.imageAltCoverage.withAlt / s.imageAltCoverage.total;
  if (altRatio >= 0.85) {
    score += 8;
    strengths.push(`${Math.round(altRatio * 100)}% of images have alt text.`);
  } else if (altRatio >= 0.5) {
    score += 4;
    recommendations.push("Add alt text to all informational images.");
  } else if (s.imageAltCoverage.total > 0) {
    weaknesses.push(
      `Only ${Math.round(altRatio * 100)}% of images have alt text.`,
    );
    recommendations.push("Add descriptive alt text to all images.");
  }

  if (s.textBytes < 500) {
    weaknesses.push("Very little visible text — likely hydrated client-side.");
    recommendations.push(
      "Server-render core copy so AI agents can read it without executing JS.",
    );
  } else if (s.textBytes > 30_000) {
    recommendations.push(
      "Page is text-heavy — consider summarizing into clearly labeled sections.",
    );
  }

  return finalize(score, "Semantic clarity", strengths, weaknesses, recommendations, evidence);
}

function scoreSchema(s: PageSnapshot): SubScore {
  let score = 0;
  const strengths: string[] = [];
  const weaknesses: string[] = [];
  const recommendations: string[] = [];
  const evidence: string[] = [];

  const types = collectSchemaTypes(s);
  const hasJsonLd = s.jsonLdBlocks.length > 0;

  if (s.jsonLdBlocks.length === 0) {
    weaknesses.push("No JSON-LD structured data on the page.");
    recommendations.push(
      "Add JSON-LD with at minimum Organization and WebPage; ideally Drug, MedicalCondition, and FAQPage.",
    );
  } else if (s.jsonLdBlocks.length === 1) {
    score += 35;
    strengths.push("1 JSON-LD block detected.");
  } else if (s.jsonLdBlocks.length === 2) {
    score += 50;
    strengths.push(`${s.jsonLdBlocks.length} JSON-LD blocks detected.`);
  } else {
    score += 60;
    strengths.push(`${s.jsonLdBlocks.length} JSON-LD blocks detected.`);
  }

  const hasDrug = types.has("drug");
  const hasMedicalCondition = types.has("medicalcondition");
  const hasFAQ = types.has("faqpage") || types.has("faq");
  const hasOrg = types.has("organization");
  const hasWebPage =
    types.has("webpage") || types.has("medicalwebpage") || types.has("medicalentity");
  const hasBreadcrumb = types.has("breadcrumblist");

  const rewards: { ok: boolean; pts: number; label: string }[] = [
    { ok: hasDrug, pts: 14, label: "Drug" },
    { ok: hasMedicalCondition, pts: 8, label: "MedicalCondition" },
    { ok: hasFAQ, pts: 8, label: "FAQPage" },
    { ok: hasWebPage, pts: 6, label: "MedicalWebPage / WebPage" },
    { ok: hasOrg, pts: 4, label: "Organization" },
    { ok: hasBreadcrumb, pts: 3, label: "BreadcrumbList" },
  ];

  for (const r of rewards) {
    if (r.ok) {
      score += r.pts;
      strengths.push(`Schema includes ${r.label}.`);
    } else if (hasJsonLd) {
      recommendations.push(`Add ${r.label} structured data.`);
    }
  }

  if (s.microdataItemTypes.length > 0) {
    score += 5;
    strengths.push(
      `Microdata itemtypes present (${s.microdataItemTypes.length}).`,
    );
    evidence.push(
      `Microdata: ${s.microdataItemTypes.slice(0, 3).join(", ")}`,
    );
  }

  if (types.size > 0) {
    evidence.push(
      `Detected schema types: ${Array.from(types).slice(0, 6).join(", ")}`,
    );
  }

  return finalize(score, "Schema markup", strengths, weaknesses, recommendations, evidence);
}

function scoreClinical(s: PageSnapshot): SubScore {
  let score = 0;
  const strengths: string[] = [];
  const weaknesses: string[] = [];
  const recommendations: string[] = [];
  const evidence: string[] = [];

  const text = s.fullText;
  const lower = text.toLowerCase();

  const sampleSize = /\bn\s*=\s*\d{2,}\b/i.exec(text);
  if (sampleSize) {
    score += 18;
    strengths.push("Includes study sample size (n=).");
    evidence.push(neighborhood(text, sampleSize.index, 140));
  } else {
    weaknesses.push("No study sample size (n=) found in text.");
    recommendations.push(
      "Cite n= for any efficacy claim so AI agents can attribute the finding.",
    );
  }

  const pValue = /\bp\s*[<=]\s*0?\.\d+\b/i.exec(text);
  const hr = /\b(?:HR|RR|OR)\s*[:=]?\s*0?\.\d+\b/.exec(text);
  if (pValue) {
    score += 16;
    strengths.push("Reports p-values for at least one outcome.");
    evidence.push(neighborhood(text, pValue.index, 140));
  } else if (hr) {
    score += 10;
    strengths.push("Reports a hazard / odds / relative ratio.");
    evidence.push(neighborhood(text, hr.index, 140));
  } else {
    weaknesses.push("No statistical effect sizes (p-value / HR / OR) detected.");
    recommendations.push(
      "Surface effect sizes (p-value, HR, OR, or absolute risk reduction) alongside efficacy claims.",
    );
  }

  if (/clinicaltrials\.gov|\bNCT\d{6,}\b/i.test(text)) {
    score += 14;
    strengths.push("Links/refers to ClinicalTrials.gov or NCT identifier.");
  } else {
    recommendations.push(
      "Cite ClinicalTrials.gov / NCT IDs for the studies behind your claims.",
    );
  }

  const studyMatches =
    text.match(/\b(study|studies|trial|trials|phase\s+(?:1|2|3|i{1,3}))\b/gi) ||
    [];
  if (studyMatches.length >= 5) {
    score += 12;
    strengths.push(
      `${studyMatches.length} mentions of study/trial language.`,
    );
  } else if (studyMatches.length >= 1) {
    score += 6;
  } else {
    weaknesses.push("Page rarely uses study/trial vocabulary.");
  }

  const endpointMatch = /\b(primary\s+endpoint|secondary\s+endpoint|outcome|efficacy)\b/i.exec(
    text,
  );
  if (endpointMatch) {
    score += 10;
    strengths.push("Mentions endpoint / efficacy outcomes.");
    evidence.push(neighborhood(text, endpointMatch.index, 140));
  } else {
    recommendations.push(
      "Label efficacy claims with the endpoint they map to (primary / secondary).",
    );
  }

  const percentReductions = (text.match(/\b\d{1,2}(?:\.\d+)?\s*%\s*(reduction|increase|decrease|improvement|response|remission)/gi) ||
    [])
    .slice(0, 3);
  if (percentReductions.length > 0) {
    score += 8;
    strengths.push(
      `Quantitative outcome language present (e.g., "${percentReductions[0]}").`,
    );
  }

  if (/approved\s+by\s+the\s+fda|fda[-\s]approved/i.test(lower)) {
    score += 6;
    strengths.push("References FDA approval explicitly.");
  }

  return finalize(score, "Clinical claim visibility", strengths, weaknesses, recommendations, evidence);
}

function scoreSafety(s: PageSnapshot): SubScore {
  let score = 0;
  const strengths: string[] = [];
  const weaknesses: string[] = [];
  const recommendations: string[] = [];
  const evidence: string[] = [];

  const text = s.fullText;
  const lower = text.toLowerCase();

  if (s.hasIsiSection) {
    score += 28;
    strengths.push("Important Safety Information section is present.");
    const isiMatch = /important\s+safety\s+information/i.exec(text);
    if (isiMatch) {
      const positionPct = isiMatch.index / Math.max(1, text.length);
      if (positionPct <= 0.4) {
        score += 12;
        strengths.push(
          `ISI appears in the first ${Math.round(positionPct * 100)}% of the page — good prominence.`,
        );
      } else if (positionPct <= 0.7) {
        score += 6;
        recommendations.push(
          "Move or duplicate ISI higher on the page so AI agents see it before truncating.",
        );
      } else {
        weaknesses.push("ISI is buried near the bottom of the page.");
        recommendations.push(
          "Surface ISI in a persistent header or above-the-fold region.",
        );
      }
      evidence.push(neighborhood(text, isiMatch.index, 200));
    }
  } else {
    weaknesses.push("No Important Safety Information section detected.");
    recommendations.push(
      "Add a clearly labeled Important Safety Information section.",
    );
  }

  if (s.hasPrescribingInfoLink) {
    score += 16;
    strengths.push("References Prescribing Information / Full PI.");
  } else {
    weaknesses.push("No Prescribing Information reference found.");
    recommendations.push(
      "Link to the Full Prescribing Information PDF with descriptive anchor text.",
    );
  }

  if (s.hasMedicationGuide) {
    score += 14;
    strengths.push("References Medication Guide.");
  } else {
    recommendations.push(
      "Link to the Medication Guide where required by labeling.",
    );
  }

  if (s.hasBlackBoxWarning) {
    score += 10;
    strengths.push("Boxed Warning is acknowledged in copy.");
  }

  if (
    /report\s+(side\s+effects|adverse\s+events)|fda\s*medwatch|1-?800-?fda-?1088/i.test(
      lower,
    )
  ) {
    score += 8;
    strengths.push("Provides adverse-event reporting guidance (FDA MedWatch).");
  } else {
    recommendations.push(
      "Include FDA MedWatch reporting language (1-800-FDA-1088).",
    );
  }

  if (
    /contraindication|warnings\s+and\s+precautions|adverse\s+reactions/i.test(
      lower,
    )
  ) {
    score += 6;
    strengths.push("Uses standard label section names (warnings, contraindications, adverse reactions).");
  }

  return finalize(score, "Safety information prominence", strengths, weaknesses, recommendations, evidence);
}

function finalize(
  score: number,
  label: string,
  strengths: string[],
  weaknesses: string[],
  recommendations: string[],
  evidence: string[],
): SubScore {
  const clamped = clamp(Math.round(score), 0, 100);
  const summary = summaryForCriterion(label, clamped);
  return {
    score: clamped,
    summary,
    strengths: dedupe(strengths).slice(0, 4),
    weaknesses: dedupe(weaknesses).slice(0, 4),
    recommendations: dedupe(recommendations).slice(0, 4),
    evidence: dedupe(evidence).slice(0, 3),
  };
}

function summaryForCriterion(label: string, score: number): string {
  const tier =
    score >= 85
      ? "looks strong"
      : score >= 70
        ? "is in decent shape with room to improve"
        : score >= 55
          ? "needs meaningful work"
          : "is a major weakness";
  return `${label} ${tier} based on the deterministic signals from the page.`;
}

function collectTopRecommendations(
  criteria: { recommendations: string[]; score: number }[],
): string[] {
  const ordered = [...criteria].sort((a, b) => a.score - b.score);
  const out: string[] = [];
  for (const c of ordered) {
    for (const r of c.recommendations) {
      if (!out.includes(r)) out.push(r);
      if (out.length >= 5) return out;
    }
  }
  return out;
}

function headlineFor(score: number): string {
  if (score >= 85) return "Page is well-structured for AI agent discovery.";
  if (score >= 70) return "Page is mostly AI-ready but has fixable gaps.";
  if (score >= 55)
    return "Page is partially discoverable — several signals are missing.";
  return "Page is not yet structured for reliable AI agent discovery.";
}

function summaryFor(s: PageSnapshot, score: number): string {
  const bits: string[] = [];
  bits.push(
    s.jsonLdBlocks.length === 0
      ? "no JSON-LD structured data was found"
      : `${s.jsonLdBlocks.length} JSON-LD block${s.jsonLdBlocks.length > 1 ? "s" : ""} were detected`,
  );
  bits.push(
    s.hasIsiSection
      ? "Important Safety Information is present"
      : "Important Safety Information was not detected",
  );
  bits.push(
    s.hasPrescribingInfoLink
      ? "Prescribing Information is referenced"
      : "no Prescribing Information reference was found",
  );
  return `Heuristic-only assessment: overall ${score}/100. On this page, ${bits.join("; ")}. Run again with an OpenAI or Anthropic key for a richer LLM-graded analysis.`;
}

function collectSchemaTypes(s: PageSnapshot): Set<string> {
  const types = new Set<string>();
  for (const block of s.jsonLdBlocks) collectTypeStrings(block, types);
  for (const t of s.microdataItemTypes) {
    types.add(t.split("/").pop()?.toLowerCase() || t.toLowerCase());
  }
  return types;
}

function collectTypeStrings(node: unknown, out: Set<string>): void {
  if (!node) return;
  if (Array.isArray(node)) {
    for (const item of node) collectTypeStrings(item, out);
    return;
  }
  if (typeof node === "object") {
    const obj = node as Record<string, unknown>;
    const t = obj["@type"];
    if (typeof t === "string") out.add(t.toLowerCase());
    else if (Array.isArray(t)) {
      for (const v of t) {
        if (typeof v === "string") out.add(v.toLowerCase());
      }
    }
    for (const k of Object.keys(obj)) {
      if (k === "@type") continue;
      collectTypeStrings(obj[k], out);
    }
  }
}

function neighborhood(text: string, index: number, span: number): string {
  const half = Math.floor(span / 2);
  const start = Math.max(0, index - half);
  const end = Math.min(text.length, index + half);
  const slice = text.slice(start, end).replace(/\s+/g, " ").trim();
  return (start > 0 ? "…" : "") + slice + (end < text.length ? "…" : "");
}

function dedupe(arr: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const v of arr) {
    const k = v.trim();
    if (!k || seen.has(k)) continue;
    seen.add(k);
    out.push(k);
  }
  return out;
}
