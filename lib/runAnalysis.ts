import type { PageSnapshot } from "./fetchPage";
import {
  AnalysisResult,
  Provider,
  analyzeWithOpenAI,
} from "./analyze";
import { analyzeWithAnthropic } from "./anthropic";
import { analyzeHeuristic } from "./heuristicScore";

interface ProviderError {
  provider: Provider;
  error: string;
}

/**
 * Try OpenAI first, then Claude (Anthropic), then a deterministic
 * heuristic scorer. The heuristic scorer needs no API key, so the
 * pipeline always returns a result — even with zero LLM credit.
 */
export async function runAnalysis(snapshot: PageSnapshot): Promise<AnalysisResult> {
  const fallbacks: ProviderError[] = [];
  const order = pickOrder();

  for (const step of order) {
    if (step === "openai") {
      if (!process.env.OPENAI_API_KEY) {
        fallbacks.push({ provider: "openai", error: "OPENAI_API_KEY not set" });
        continue;
      }
      try {
        const result = await analyzeWithOpenAI(snapshot);
        return decorate(result, fallbacks);
      } catch (err) {
        fallbacks.push({ provider: "openai", error: friendlyError(err) });
      }
    } else if (step === "anthropic") {
      if (!process.env.ANTHROPIC_API_KEY) {
        fallbacks.push({
          provider: "anthropic",
          error: "ANTHROPIC_API_KEY not set",
        });
        continue;
      }
      try {
        const result = await analyzeWithAnthropic(snapshot);
        return decorate(result, fallbacks, anthropicNote(fallbacks));
      } catch (err) {
        fallbacks.push({ provider: "anthropic", error: friendlyError(err) });
      }
    }
  }

  const note = heuristicNote(fallbacks);
  const result = analyzeHeuristic(snapshot, note);
  result.fallbacksTried = fallbacks;
  return result;
}

function pickOrder(): ("openai" | "anthropic")[] {
  const pref = (process.env.LLM_PROVIDER_ORDER || "openai,anthropic")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s === "openai" || s === "anthropic") as (
    | "openai"
    | "anthropic"
  )[];
  return pref.length > 0 ? pref : ["openai", "anthropic"];
}

function decorate(
  result: AnalysisResult,
  fallbacks: ProviderError[],
  note?: string,
): AnalysisResult {
  if (fallbacks.length > 0) {
    result.fallbacksTried = fallbacks;
    result.providerNote = note ?? result.providerNote;
  }
  return result;
}

function anthropicNote(fallbacks: ProviderError[]): string | undefined {
  const openai = fallbacks.find((f) => f.provider === "openai");
  if (!openai) return undefined;
  if (/quota|billing|insufficient|payment/i.test(openai.error)) {
    return "OpenAI credit unavailable — scored with Claude (Anthropic) instead.";
  }
  return `OpenAI failed (${openai.error}); scored with Claude (Anthropic) instead.`;
}

function heuristicNote(fallbacks: ProviderError[]): string {
  if (fallbacks.length === 0) {
    return "No LLM provider configured — scored with the built-in heuristic engine.";
  }
  const reasons = fallbacks
    .map((f) => `${labelFor(f.provider)} (${f.error})`)
    .join("; ");
  return `Both LLM providers unavailable: ${reasons}. Falling back to the built-in heuristic scorer (no API credit required).`;
}

function labelFor(p: Provider): string {
  if (p === "openai") return "OpenAI";
  if (p === "anthropic") return "Claude";
  return "Heuristic";
}

function friendlyError(err: unknown): string {
  if (err && typeof err === "object") {
    const e = err as {
      status?: number;
      code?: string;
      message?: string;
      error?: { message?: string; code?: string };
    };
    const status = e.status;
    const code = e.code || e.error?.code;
    const msg = e.error?.message || e.message || "Unknown error";

    if (status === 401) return "Invalid API key";
    if (status === 429 && /quota|insufficient|billing/i.test(msg)) {
      return "Out of credit / quota";
    }
    if (status === 429) return "Rate limited";
    if (code) return `${code}: ${truncate(msg, 160)}`;
    if (status) return `HTTP ${status}: ${truncate(msg, 160)}`;
    return truncate(msg, 200);
  }
  return String(err);
}

function truncate(s: string, max: number): string {
  if (!s) return "";
  return s.length <= max ? s : s.slice(0, max) + "…";
}
