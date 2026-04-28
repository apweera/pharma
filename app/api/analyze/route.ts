import { NextResponse } from "next/server";
import { fetchAndExtract } from "@/lib/fetchPage";
import { runAnalysis } from "@/lib/runAnalysis";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  let body: { url?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON body. Expected { url: string }." },
      { status: 400 },
    );
  }

  const rawUrl = (body.url || "").trim();
  if (!rawUrl) {
    return NextResponse.json({ error: "Missing 'url' field." }, { status: 400 });
  }

  let normalized: URL;
  try {
    normalized = new URL(/^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`);
  } catch {
    return NextResponse.json(
      { error: "That doesn't look like a valid URL." },
      { status: 400 },
    );
  }

  if (!/^https?:$/.test(normalized.protocol)) {
    return NextResponse.json(
      { error: "Only http(s) URLs are supported." },
      { status: 400 },
    );
  }

  try {
    const snapshot = await fetchAndExtract(normalized.toString());
    if (snapshot.status >= 400) {
      return NextResponse.json(
        {
          error: `The site returned HTTP ${snapshot.status}. Try a different URL or check the page directly.`,
        },
        { status: 502 },
      );
    }

    const result = await runAnalysis(snapshot);
    return NextResponse.json(result);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Unknown error";
    const isAbort =
      err instanceof Error && /aborted|timeout/i.test(err.message);
    return NextResponse.json(
      {
        error: isAbort
          ? "Fetching that URL took too long. Try again or pick a faster page."
          : `Analysis failed: ${message}`,
      },
      { status: 500 },
    );
  }
}
