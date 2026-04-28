import * as cheerio from "cheerio";

export interface PageSnapshot {
  url: string;
  finalUrl: string;
  status: number;
  fetchedAt: string;
  title: string;
  metaDescription: string;
  canonical: string;
  lang: string;
  htmlBytes: number;
  textBytes: number;
  textPreview: string;
  fullText: string;
  headings: { tag: string; text: string }[];
  jsonLdBlocks: unknown[];
  microdataItemTypes: string[];
  rdfaTypeofs: string[];
  metaTags: { name: string; content: string }[];
  openGraph: Record<string, string>;
  twitterCard: Record<string, string>;
  links: { internal: number; external: number };
  hasIsiSection: boolean;
  hasBlackBoxWarning: boolean;
  hasMedicationGuide: boolean;
  hasPrescribingInfoLink: boolean;
  imageAltCoverage: { total: number; withAlt: number };
}

const MAX_TEXT_CHARS = 60_000;

/**
 * Pulls a URL's HTML and extracts the structural signals an AI agent
 * would rely on to discover, understand, and trust pharma content.
 */
export async function fetchAndExtract(url: string): Promise<PageSnapshot> {
  const userAgent =
    process.env.FETCH_USER_AGENT ||
    "Mozilla/5.0 (compatible; PharmaAEOScanner/1.0; +https://example.com/bot)";

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20_000);

  let res: Response;
  try {
    res = await fetch(url, {
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent": userAgent,
        Accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
      },
    });
  } finally {
    clearTimeout(timeout);
  }

  const html = await res.text();
  const $ = cheerio.load(html);

  const title = ($("head > title").first().text() || "").trim();
  const metaDescription =
    $('meta[name="description"]').attr("content")?.trim() || "";
  const canonical = $('link[rel="canonical"]').attr("href")?.trim() || "";
  const lang = $("html").attr("lang")?.trim() || "";

  const headings: { tag: string; text: string }[] = [];
  $("h1, h2, h3, h4").each((_, el) => {
    const tag = String((el as { tagName?: string }).tagName || "").toLowerCase();
    const text = $(el).text().replace(/\s+/g, " ").trim();
    if (tag && text) headings.push({ tag, text });
  });

  const jsonLdBlocks: unknown[] = [];
  $('script[type="application/ld+json"]').each((_, el) => {
    const raw = $(el).contents().text();
    if (!raw) return;
    try {
      jsonLdBlocks.push(JSON.parse(raw));
    } catch {
      jsonLdBlocks.push({ __parseError: true, raw: raw.slice(0, 500) });
    }
  });

  const microdataItemTypes: string[] = [];
  $("[itemtype]").each((_, el) => {
    const v = $(el).attr("itemtype");
    if (v) microdataItemTypes.push(v.trim());
  });

  const rdfaTypeofs: string[] = [];
  $("[typeof]").each((_, el) => {
    const v = $(el).attr("typeof");
    if (v) rdfaTypeofs.push(v.trim());
  });

  const metaTags: { name: string; content: string }[] = [];
  const openGraph: Record<string, string> = {};
  const twitterCard: Record<string, string> = {};
  $("meta").each((_, el) => {
    const $el = $(el);
    const name = $el.attr("name") || $el.attr("property") || "";
    const content = $el.attr("content") || "";
    if (!name || !content) return;
    metaTags.push({ name, content });
    if (name.startsWith("og:")) openGraph[name] = content;
    if (name.startsWith("twitter:")) twitterCard[name] = content;
  });

  let internal = 0;
  let external = 0;
  const host = safeHost(res.url || url) ?? undefined;
  $("a[href]").each((_, el) => {
    const href = $(el).attr("href") || "";
    if (!href) return;
    const linkHost = safeHost(href, host);
    if (!linkHost || linkHost === host) internal += 1;
    else external += 1;
  });

  let imgsTotal = 0;
  let imgsAlt = 0;
  $("img").each((_, el) => {
    imgsTotal += 1;
    const alt = $(el).attr("alt");
    if (alt && alt.trim()) imgsAlt += 1;
  });

  $(
    "script, style, noscript, iframe, svg, link, meta, template",
  ).remove();
  const fullText = $("body").text().replace(/\s+/g, " ").trim();

  const lowerText = fullText.toLowerCase();
  const hasIsiSection =
    /important\s+safety\s+information/.test(lowerText) ||
    /\bisi\b/.test(lowerText);
  const hasBlackBoxWarning =
    /boxed\s+warning|black\s*box\s+warning/.test(lowerText);
  const hasMedicationGuide = /medication\s+guide/.test(lowerText);
  const hasPrescribingInfoLink =
    /prescribing\s+information|full\s+prescribing\s+information|\bpi\b/.test(
      lowerText,
    );

  return {
    url,
    finalUrl: res.url || url,
    status: res.status,
    fetchedAt: new Date().toISOString(),
    title,
    metaDescription,
    canonical,
    lang,
    htmlBytes: html.length,
    textBytes: fullText.length,
    textPreview: fullText.slice(0, 600),
    fullText: fullText.slice(0, MAX_TEXT_CHARS),
    headings,
    jsonLdBlocks,
    microdataItemTypes,
    rdfaTypeofs,
    metaTags,
    openGraph,
    twitterCard,
    links: { internal, external },
    hasIsiSection,
    hasBlackBoxWarning,
    hasMedicationGuide,
    hasPrescribingInfoLink,
    imageAltCoverage: { total: imgsTotal, withAlt: imgsAlt },
  };
}

function safeHost(href: string, fallback?: string): string | null {
  try {
    return new URL(href, fallback ? `https://${fallback}` : undefined).host;
  } catch {
    return null;
  }
}
