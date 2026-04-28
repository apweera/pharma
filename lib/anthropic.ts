import Anthropic from "@anthropic-ai/sdk";
import type { PageSnapshot } from "./fetchPage";
import {
  AnalysisResult,
  SCHEMA_INSTRUCTIONS,
  SYSTEM_PROMPT,
  assembleResult,
  buildUserPayload,
  safeJson,
} from "./analyze";

export async function analyzeWithAnthropic(
  snapshot: PageSnapshot,
): Promise<AnalysisResult> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error("ANTHROPIC_API_KEY is not set");
  }

  const client = new Anthropic({ apiKey });
  const model = process.env.ANTHROPIC_MODEL || "claude-3-5-haiku-latest";

  const userPayload = buildUserPayload(snapshot);

  const message = await client.messages.create({
    model,
    max_tokens: 4096,
    temperature: 0.2,
    system: `${SYSTEM_PROMPT}\n\nIMPORTANT: Respond with a single JSON object and nothing else — no prose, no markdown fences.`,
    messages: [
      {
        role: "user",
        content: `${SCHEMA_INSTRUCTIONS}\n\n--- PAGE SIGNALS ---\n${userPayload}`,
      },
    ],
  });

  const text = message.content
    .map((block) => (block.type === "text" ? block.text : ""))
    .join("\n");

  return assembleResult(snapshot, safeJson(text), "anthropic");
}
