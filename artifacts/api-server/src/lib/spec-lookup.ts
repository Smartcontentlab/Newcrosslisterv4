/**
 * Optional detail lookup after the photos have been read.
 *
 * Uses only free, keyless sources: the seller's own product URL (if they entered one)
 * and Wikipedia / Wikimedia extracts for a brand + model search. NVIDIA then copies
 * facts that appear in that text. Nothing is invented; if the lookup finds nothing
 * useful the seller still fills the form by hand.
 */

import { extractJsonObject, nimChat, nimConfigured } from "./nim";

export type SpecLookupInput = {
  brand?: string;
  model?: string;
  title?: string;
  sourceUrl?: string;
  category?: string;
};

export type SpecLookupResult = {
  query: string;
  sources: Array<{ label: string; url: string }>;
  facts: Record<string, string>;
  notes: string[];
  extract: string;
};

const PRIVATE_HOST = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[0-1])\.|0\.0\.0\.0|\[::1\])/i;
const MAX_BYTES = 400_000;
const FACT_KEYS = ["brand", "model", "material", "size", "color", "category", "subcategory", "department", "style"] as const;

function allowedUrl(value: string): URL | null {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    if (PRIVATE_HOST.test(url.hostname)) return null;
    return url;
  } catch {
    return null;
  }
}

async function fetchText(url: string): Promise<string> {
  const parsed = allowedUrl(url);
  if (!parsed) throw new Error("That link cannot be looked up.");
  const response = await fetch(parsed, {
    headers: { "User-Agent": "CrossLinkOS/0.7 (reseller listing helper; +https://crosslinkos.vercel.app)", Accept: "text/html,application/json,text/plain" },
    redirect: "follow",
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) throw new Error(`The lookup page answered ${response.status}.`);
  const buffer = Buffer.from(await response.arrayBuffer());
  return buffer.subarray(0, MAX_BYTES).toString("utf8");
}

function stripHtml(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 6000);
}

async function wikipediaExtract(query: string): Promise<{ title: string; url: string; extract: string } | null> {
  const searchUrl = `https://en.wikipedia.org/w/api.php?action=opensearch&limit=3&namespace=0&format=json&search=${encodeURIComponent(query)}`;
  const search = JSON.parse(await fetchText(searchUrl)) as [string, string[], string[], string[]];
  const title = search[1]?.[0];
  const pageUrl = search[3]?.[0];
  if (!title || !pageUrl) return null;
  const summary = JSON.parse(await fetchText(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`)) as { title?: string; extract?: string; content_urls?: { desktop?: { page?: string } } };
  if (!summary.extract) return null;
  return { title: summary.title ?? title, url: summary.content_urls?.desktop?.page ?? pageUrl, extract: summary.extract.slice(0, 4000) };
}

function heuristicFacts(text: string): Record<string, string> {
  const facts: Record<string, string> = {};
  const material = /\b(cotton|linen|wool|cashmere|silk|leather|suede|denim|polyester|nylon|rayon|spandex|elastane|fleece|canvas)\b/i.exec(text);
  if (material) facts.material = material[1][0].toUpperCase() + material[1].slice(1).toLowerCase();
  return facts;
}

async function factsFromText(text: string, hints: SpecLookupInput): Promise<Record<string, string>> {
  const fallback = heuristicFacts(text);
  if (!nimConfigured() || !text.trim()) return fallback;
  try {
    const result = await nimChat({
      kind: "text",
      maxTokens: 400,
      temperature: 0.1,
      messages: [
        { role: "system", content: `Extract listing facts that are stated in the SOURCE TEXT. Reply with one JSON object using only these keys: ${FACT_KEYS.join(", ")}. Use an empty string when the text does not say. Never guess.` },
        { role: "user", content: `Seller hints: ${JSON.stringify(hints)}\n\nSOURCE TEXT:\n${text.slice(0, 5000)}` },
      ],
    });
    const parsed = extractJsonObject(result.text) ?? {};
    const facts: Record<string, string> = { ...fallback };
    for (const key of FACT_KEYS) {
      const value = typeof parsed[key] === "string" ? parsed[key].replace(/\s+/g, " ").trim().slice(0, 200) : "";
      if (value) facts[key] = value;
    }
    return facts;
  } catch {
    return fallback;
  }
}

export async function lookupSpecs(input: SpecLookupInput): Promise<SpecLookupResult> {
  const query = [input.brand, input.model, input.title].filter((part) => part && part.trim()).join(" ").trim();
  const sources: Array<{ label: string; url: string }> = [];
  const notes: string[] = [];
  const chunks: string[] = [];

  if (input.sourceUrl?.trim()) {
    try {
      const html = await fetchText(input.sourceUrl.trim());
      const text = stripHtml(html);
      if (text) {
        chunks.push(text);
        sources.push({ label: "Seller product link", url: input.sourceUrl.trim() });
      } else notes.push("The product link opened but had no readable text.");
    } catch (error) {
      notes.push(error instanceof Error ? error.message : "The product link could not be read.");
    }
  }

  if (query) {
    try {
      const wiki = await wikipediaExtract(query);
      if (wiki) {
        chunks.push(`${wiki.title}. ${wiki.extract}`);
        sources.push({ label: wiki.title, url: wiki.url });
      } else notes.push("Wikipedia had no page for that brand and model.");
    } catch (error) {
      notes.push(error instanceof Error ? `Wikipedia lookup failed: ${error.message}` : "Wikipedia lookup failed.");
    }
  } else if (!input.sourceUrl?.trim()) {
    notes.push("Add a brand and model, or a product link, before looking up specs.");
  }

  const extract = chunks.join("\n\n").slice(0, 6000);
  const facts = extract ? await factsFromText(extract, input) : {};
  if (!Object.keys(facts).length) notes.push("No extra specs were found. Fill material, size and model from the tag.");
  return { query, sources, facts, notes, extract: extract.slice(0, 1200) };
}
