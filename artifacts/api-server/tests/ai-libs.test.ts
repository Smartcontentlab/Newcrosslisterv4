import assert from "node:assert/strict";
import { nimChat, resetNimState, NimError, cleanModelText, extractJsonObject } from "../src/lib/nim";
import { finishCopy, templateCopy, generatePlatformCopy, cleanHashtags, guardBody, allowedStatusTags, type CopyFacts } from "../src/lib/listing-copy";
import { titleCase } from "../src/lib/title-case";
import { stripTitleSize } from "../src/lib/listing-copy";
import { buildQuery, summarize, findComps, resetCompsCache, compsEstimate } from "../src/lib/comps";
import { normalizePhotoFacts, mergePhotoFacts, readPhotos } from "../src/lib/photo-read";
import { relevantTrends } from "../src/lib/platform-playbooks";
import { estimateWeight } from "../src/lib/weight";
import { coverScore, normalizeRole } from "../src/lib/photo-role";

const realFetch = globalThis.fetch;
let calls: Array<{ url: string; body?: any }> = [];
type Handler = (url: string, init?: RequestInit) => Response | Promise<Response>;
const mockFetch = (handler: Handler) => { calls = []; globalThis.fetch = (async (input: any, init?: RequestInit) => { const url = String(input); calls.push({ url, body: (() => { try { return init?.body ? JSON.parse(String(init.body)) : undefined; } catch { return undefined; } })() }); return handler(url, init); }) as any; };
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json" } });
const chat = (content: string) => json({ choices: [{ message: { content } }] });
const models = (ids: string[]) => json({ data: ids.map((id) => ({ id })) });
let passed = 0;
const test = async (name: string, fn: () => Promise<void> | void) => { try { resetNimState(); resetCompsCache(); await fn(); passed++; console.log("ok  -", name); } catch (e) { console.error("FAIL -", name, "\n", e); process.exitCode = 1; } };

process.env.NVIDIA_NIM_API_KEY = "test-key-not-real";

await test("nim: retired configured model is ignored, live model used", async () => {
  process.env.NVIDIA_NIM_MODEL = "meta/llama-3.3-70b-instruct";
  mockFetch((url, init) => url.endsWith("/models") ? models(["nvidia/nemotron-3.5-lightning-30b-a3b", "google/gemma-4-31b-it"]) : chat("hello"));
  const r = await nimChat({ messages: [{ role: "user", content: "hi" }] });
  assert.equal(r.text, "hello");
  const used = calls.filter((c) => c.body).map((c) => c.body.model);
  assert.ok(!used.includes("meta/llama-3.3-70b-instruct"), "must not send retired model");
  assert.equal(used[0], "nvidia/nemotron-3.5-lightning-30b-a3b", "first choice is the model verified to answer");
  delete process.env.NVIDIA_NIM_MODEL;
});
await test("nim: configured live model goes first", async () => {
  process.env.NVIDIA_NIM_MODEL = "nvidia/nemotron-3.5-lightning-30b-a3b";
  mockFetch((url) => url.endsWith("/models") ? models(["nvidia/nemotron-3.5-lightning-30b-a3b", "google/gemma-4-31b-it"]) : chat("x"));
  await nimChat({ messages: [{ role: "user", content: "hi" }] });
  assert.equal(calls.find((c) => c.body)!.body.model, "nvidia/nemotron-3.5-lightning-30b-a3b");
  delete process.env.NVIDIA_NIM_MODEL;
});
await test("nim: falls through 404 then 429 to a working model, strips think", async () => {
  let n = 0;
  mockFetch((url) => { if (url.endsWith("/models")) return models(["mistralai/mistral-large-2-instruct", "nvidia/llama-3.1-nemotron-70b-instruct", "google/gemma-4-31b-it"]); n++; if (n === 1) return json({ detail: "not found" }, 404); if (n === 2) return json({}, 429); return chat("<think>plan</think>{\"a\":1}"); });
  const r = await nimChat({ messages: [{ role: "user", content: "hi" }] });
  assert.equal(r.text, '{"a":1}'); assert.equal(r.model, "google/gemma-4-31b-it");
});
await test("nim: models list unavailable still works with defaults", async () => {
  mockFetch((url) => url.endsWith("/models") ? json({}, 500) : chat("ok"));
  assert.equal((await nimChat({ messages: [{ role: "user", content: "hi" }] })).text, "ok");
});
await test("nim: auth failure is immediate and readable, key never in message", async () => {
  mockFetch((url) => url.endsWith("/models") ? models(["google/gemma-4-31b-it"]) : json({}, 401));
  await assert.rejects(nimChat({ messages: [{ role: "user", content: "hi" }] }), (e: any) => e instanceof NimError && e.code === "auth" && !e.message.includes("test-key-not-real"));
});
await test("nim: all models fail -> readable reason", async () => {
  mockFetch((url) => url.endsWith("/models") ? models(["google/gemma-4-31b-it", "mistralai/mistral-large"]) : json({ error: "overloaded" }, 503));
  await assert.rejects(nimChat({ messages: [{ role: "user", content: "hi" }] }), (e: any) => e instanceof NimError && /could not answer/.test(e.message) && /503/.test(e.message));
});
await test("nim: missing key", async () => {
  const k = process.env.NVIDIA_NIM_API_KEY; delete process.env.NVIDIA_NIM_API_KEY;
  await assert.rejects(nimChat({ messages: [] }), (e: any) => e.code === "not_configured");
  process.env.NVIDIA_NIM_API_KEY = k;
});
await test("nim: helpers", () => {
  assert.equal(cleanModelText("<think>x</think> hi"), "hi");
  assert.deepEqual(extractJsonObject("Sure!\n```json\n{\"a\":1,}\n```"), { a: 1 });
});

const jeans: CopyFacts = { title: "501 Straight Jeans", brand: "Levi's", condition: "good", size: "30 x 32", color: "medium wash blue", measurements: "Waist: 15 in flat · Inseam: 31 in", material: "100% cotton denim", flaws: "small fade at the left knee", description: "1990s pair" };

await test("copy: guard removes unsupported claims and numbers", () => {
  const g = guardBody("Great jeans. Smoke-free home. Inseam is 33 inches. Waist 15 in flat. Ships next day.", jeans);
  assert.ok(!/smoke/i.test(g.body)); assert.ok(!/33/.test(g.body)); assert.ok(!/next day/i.test(g.body)); assert.ok(/15 in flat/.test(g.body)); assert.ok(g.warnings.length >= 3);
});
await test("copy: hashtags — no brand stuffing, no unsupported status tags", () => {
  const tags = cleanHashtags(["#NWT", "nike", "Levis", "vintage", "Y2K Style", "vintage", "a"], "poshmark", jeans);
  assert.ok(!tags.includes("nwt")); assert.ok(!tags.includes("nike")); assert.ok(tags.includes("levis")); assert.ok(tags.includes("y2kstyle")); assert.equal(tags.filter((t) => t === "vintage").length, 1);
});
await test("copy: NWT allowed only with evidence, and auto-added on poshmark", () => {
  const nwt: CopyFacts = { ...jeans, condition: "new", description: "new with tags" };
  assert.ok(allowedStatusTags(nwt).has("nwt")); assert.ok(!allowedStatusTags({ ...jeans, condition: "new", description: "" }).has("nwt"));
  assert.ok(cleanHashtags(["summer"], "poshmark", nwt).includes("nwt"));
  assert.ok(!cleanHashtags(["nwt", "summer"], "depop", { ...nwt, description: "" }).includes("nwt"));
});
await test("copy: finishCopy composes per platform and enforces limits", () => {
  const raw = { title: "LEVI'S 501 STRAIGHT LEG JEANS SIZE 30X32 MEDIUM WASH VINTAGE 90S DENIM", body: "Classic 90s 501s.\n\n• Brand: Levi's\n• Waist: 15 in flat\n\nCondition: good, small fade at the left knee.\n#vintage #denim", hashtags: ["vintage", "denim", "levis", "gucci"] };
  const p = finishCopy("poshmark", jeans, raw, "m", [])!;
  assert.ok(p.title.length <= 80 && !/^[A-Z\s\d'×X]+$/.test(p.title), p.title);
  assert.ok(p.description.endsWith("#vintage #denim #levis")); assert.ok(!p.hashtags.includes("gucci"));
  assert.ok(!/\n#vintage #denim\n/.test(p.description.split("\n\n#")[0]));
  const d = finishCopy("depop", jeans, { ...raw, title: "levi's 501 straight jeans 30x32 y2k" }, "m", [])!;
  assert.ok(d.description.startsWith("Levi's 501 Straight Jeans 30x32 Y2K\n\n"), d.description.slice(0, 60)); assert.ok(d.limits.description === 1000);
  const long = finishCopy("mercari", jeans, { title: "t", body: Array.from({ length: 80 }, (_, i) => `Line ${i} about the jeans and their condition.`).join("\n"), hashtags: [] }, "m", [])!;
  assert.ok(long.description.length <= 1000); assert.ok(long.warnings.includes("Shortened to fit the length limit."));
  assert.equal(finishCopy("mercari", jeans, { title: "", body: "" }, "m", []), null);
});
await test("copy: templates exist for every platform and respect the guard", () => {
  for (const p of ["poshmark", "depop", "mercari"] as const) {
    const t = templateCopy(p, jeans, "AI down");
    assert.equal(t.source, "template"); assert.equal(t.reason, "AI down"); assert.ok(t.title.length > 5 && t.title.length <= 80); assert.ok(t.description.includes("15 in flat"), p);
    assert.ok(t.description.length <= t.limits.description);
  }
  assert.ok(templateCopy("mercari", jeans).hashtags.length <= 3); assert.ok(templateCopy("depop", jeans).hashtags.length <= 5);
});
await test("copy: depop trend words only when item fits", () => {
  assert.equal(relevantTrends("depop", "plain wool sweater").length, 0);
  assert.ok(relevantTrends("depop", "black leather riding boots square toe").some((t) => t.source.includes("riding boots")));
  assert.equal(relevantTrends("poshmark", "riding boots").length, 0);
});
await test("copy: generatePlatformCopy sends a platform-specific prompt with matching trends only", async () => {
  mockFetch((url, init) => {
    if (url.endsWith("/models")) return models(["google/gemma-4-31b-it"]);
    return chat(JSON.stringify({ title: "levi's 501 jeans", body: "90s 501s in a great wash.\nsize 30 x 32", hashtags: ["y2k", "vintage"] }));
  });
  const boots = { ...jeans, title: "Black leather riding boots", brand: "", measurements: "", condition: "fair" };
  const c = await generatePlatformCopy("depop", boots);
  assert.equal(c.source, "ai"); assert.ok(c.trendsUsed.some((s) => s.includes("riding boots")));
  const body = calls.find((x) => x.body)!.body; const sys = body.messages[0].content, user = body.messages[1].content;
  assert.ok(/Depop only/.test(sys) && /Gen Z/.test(sys)); assert.ok(/riding boots/i.test(user)); assert.ok(/Do not use status hashtags/.test(user));
  const posh = await generatePlatformCopy("poshmark", jeans); const psys = calls.filter((x) => x.body).pop()!.body.messages[0].content;
  assert.ok(/Poshmark only/.test(psys) && /friend/.test(psys) && !/Gen Z/.test(psys)); assert.equal(posh.source, "ai");
});
await test("copy: AI failure -> labelled template with the real reason", async () => {
  mockFetch((url) => url.endsWith("/models") ? models(["google/gemma-4-31b-it"]) : json({}, 503));
  const c = await generatePlatformCopy("mercari", jeans);
  assert.equal(c.source, "template"); assert.match(c.reason!, /could not answer/);
});
await test("copy: unreadable JSON gets one retry", async () => {
  let n = 0;
  mockFetch((url) => { if (url.endsWith("/models")) return models(["google/gemma-4-31b-it"]); n++; return n === 1 ? chat("Here you go! no json") : chat('{"title":"levi 501 jeans","body":"good jeans\\nsize 30 x 32","hashtags":["denim"]}'); });
  const c = await generatePlatformCopy("mercari", jeans); assert.equal(c.source, "ai"); assert.equal(n, 2);
});

await test("comps: query building", () => {
  assert.equal(buildQuery({ title: "Vintage 501 Straight Jeans size 30", brand: "Levi's" }), "Levi's 501 Straight Jeans 30");
});
await test("comps: summarize trims junk and outliers, needs 3", () => {
  const mk = (t: string, price: number, d = "2026-09-01") => ({ title: t, price, endedAt: d });
  const r = summarize([mk("A", 40), mk("B", 45), mk("C", 50), mk("lot of 10 jeans", 400), mk("D", 900), mk("E", 55)], { source: "sold", provider: "soldcomps", query: "q", windowDays: 90 })!;
  assert.equal(r.count, 4); assert.equal(r.median, 47.5); assert.ok(r.max <= 55);
  assert.equal(summarize([mk("A", 1), mk("B", 2)], { source: "sold", provider: "soldcomps", query: "q", windowDays: 90 }), null);
});
await test("comps: SoldComps success -> deterministic estimate, cached, bearer sent", async () => {
  process.env.SOLDCOMPS_API_KEY = "sc_test";
  mockFetch((url, init) => json({ items: [30, 34, 36, 38, 40, 41, 44].map((p, i) => ({ title: `Levi's 501 jeans ${i}`, soldPrice: String(p), soldCurrency: "USD", endedAt: `2026-09-0${i + 1}`, url: `https://ebay.com/itm/${i}` })) }));
  const o = await findComps({ title: "501 Jeans", brand: "Levi's" });
  assert.equal(o.result!.source, "sold"); assert.equal(o.result!.median, 38);
  assert.ok((calls[0].url).includes("api.sold-comps.com/v1/scrape?keyword=")); 
  const e = compsEstimate(o.result!); assert.equal(e.suggestedPrice, 38); assert.equal(e.confidence, "medium"); assert.match(e.reasoning, /sold prices/);
  const before = calls.length; await findComps({ title: "501 Jeans", brand: "Levi's" }); assert.equal(calls.length, before, "cached");
  assert.equal(o.result!.samples[0].endedAt, "2026-09-07");
  delete process.env.SOLDCOMPS_API_KEY;
});
await test("comps: falls back to eBay Browse asking prices, labelled", async () => {
  process.env.EBAY_CLIENT_ID = "id"; process.env.EBAY_CLIENT_SECRET = "secret";
  mockFetch((url) => url.includes("oauth2/token") ? json({ access_token: "tok", expires_in: 7200 }) : json({ itemSummaries: [50, 55, 60, 65, 70].map((p, i) => ({ title: `Jacket ${i}`, price: { value: String(p), currency: "USD" }, itemWebUrl: "https://ebay.com/x" })) }));
  const o = await findComps({ title: "Green Jacket" });
  assert.equal(o.result!.source, "active"); assert.match(compsEstimate(o.result!).reasoning, /asking prices/); assert.match(o.note, /not sold prices/);
  delete process.env.EBAY_CLIENT_ID; delete process.env.EBAY_CLIENT_SECRET;
});
await test("comps: provider failure is reported, not thrown, and not cached; no keys explains itself", async () => {
  process.env.SOLDCOMPS_API_KEY = "sc_test";
  mockFetch(() => json({}, 429));
  const o = await findComps({ title: "Something Rare" }); assert.equal(o.result, null); assert.match(o.note, /limit reached/); assert.match(o.searchUrl, /LH_Sold=1/);
  delete process.env.SOLDCOMPS_API_KEY;
  const o2 = await findComps({ title: "Other Thing" }); assert.match(o2.note, /No comps provider is connected/);
});

await test("photo: normalize + merge", () => {
  const a = normalizePhotoFacts({ title: "Black hoodie", brand: "", category: "clothing", color: "black", flaws: ["pilling"], unsure: ["brand", "size"] });
  const b = normalizePhotoFacts({ title: "Nike black hoodie", brand: "Nike", category: "Weird", size: "M", flaws: ["Pilling", "stain on cuff"], unsure: ["material"] });
  assert.equal(a.category, "Clothing"); assert.equal(b.category, "");
  const m = mergePhotoFacts([a, b]);
  assert.equal(m.title, "Black Hoodie"); assert.equal(m.brand, "Nike"); assert.equal(m.size, "M"); assert.equal(m.category, "Clothing");
  assert.deepEqual(m.flaws, ["pilling", "stain on cuff"]); assert.deepEqual(m.unsure, ["material"]);
});
await test("photo: readPhotos sends one image per request, vision model, merges; partial failure ok", async () => {
  let n = 0;
  mockFetch((url) => { if (url.endsWith("/models")) return models(["meta/llama-3.2-11b-vision-instruct", "google/gemma-4-31b-it"]); n++; if (n === 2) return json({}, 500); return chat(JSON.stringify({ title: `Item ${n}`, brand: n === 3 ? "Zara" : "", category: "Clothing", color: "red", flaws: [], unsure: [] })); });
  const img = "data:image/jpeg;base64,AAAA";
  const r = await readPhotos([img, img, img], { title: "Red top" });
  const chats = calls.filter((c) => c.body);
  assert.ok(chats.every((c) => Array.isArray(c.body.messages[1].content) && c.body.messages[1].content.filter((p: any) => p.type === "image_url").length === 1));
  assert.ok(chats.some((c) => c.body.model === "meta/llama-3.2-11b-vision-instruct")); assert.ok(r.photosRead >= 2); assert.equal(r.facts.color, "red");
});

await test("titles: every word capitalized, deliberate casing and sizes kept", () => {
  assert.equal(titleCase("Bandier green leggings"), "Bandier Green Leggings");
  assert.equal(titleCase("vintage levi's 501 jeans size 32"), "Vintage Levi's 501 Jeans Size 32");
  assert.equal(titleCase("high-waisted black/white midi skirt"), "High-Waisted Black/White Midi Skirt");
  assert.equal(titleCase("J.Crew emilie striped cardigan xl"), "J.Crew Emilie Striped Cardigan XL");
  assert.equal(titleCase("nwt patagonia fleece 3t y2k"), "NWT Patagonia Fleece 3T Y2K");
  assert.equal(titleCase("jeans 32x30"), "Jeans 32x30");
});

await test("photo roles: a whole front view beats a sharper tag photo", () => {
  assert.ok(coverScore("front", true, 6) > coverScore("tag", false, 10));
  assert.ok(coverScore("front", true, 8) > coverScore("back", true, 8));
  assert.ok(coverScore("flat_lay", true, 7) > coverScore("detail", false, 10));
  assert.equal(normalizeRole({ view: "weird", whole_item: "true", quality: "x" }).view, "other");
  assert.equal(normalizeRole({ view: "label", whole_item: false, quality: 9 }).cover < 0, true);
});

await test("stripTitleSize: sizes come off the end of titles, model numbers stay", () => {
  assert.equal(stripTitleSize("Aritzia Cream Cashmere Crewneck Cardigan M"), "Aritzia Cream Cashmere Crewneck Cardigan");
  assert.equal(stripTitleSize("PacSun Skinniest Black Jeans 32 x 32"), "PacSun Skinniest Black Jeans");
  assert.equal(stripTitleSize("Nasty Gal Halter Maxi Dress US 22"), "Nasty Gal Halter Maxi Dress");
  assert.equal(stripTitleSize("Michael Kors Chino Shorts 33", "33"), "Michael Kors Chino Shorts");
  assert.equal(stripTitleSize("Black Jeans Size 30"), "Black Jeans");
  assert.equal(stripTitleSize("Nike Air Force 1"), "Nike Air Force 1");
  assert.equal(stripTitleSize("Sweaty Betty Power Leggings Teal Small"), "Sweaty Betty Power Leggings Teal");
});

await test("finishCopy: no bundle nudge, no internal to-dos, no step labels", () => {
  const copy = finishCopy("poshmark", { title: "Old Navy Cargo Pants", brand: "Old Navy", condition: "good" }, { title: "Old Navy Cargo Pants", body: "Opening line: Navy cargo pants with an internal pocket.\nMeasurements: Not provided. Measure flat waist and inseam.\nBundle nudge: Bundle to save on shipping!\nCondition: good used condition.\nMin smart sell $35. Suggested price $45." }, "m", []);
  assert.ok(copy);
  assert.doesNotMatch(copy!.description, /bundle|not provided|measure flat|Opening line|smart sell|\$35|\$45/i);
  assert.match(copy!.description, /internal pocket/);
});

await test("estimateWeight: typical packed weight, null when unknown", () => {
  assert.equal(estimateWeight({ title: "Lululemon Align Leggings" }), 0.6);
  assert.equal(estimateWeight({ title: "Nike Air Force 1 Sneakers" }), 2.3);
  assert.equal(estimateWeight({ title: "Vintage Thing" }), null);
  assert.equal(estimateWeight({ title: "Aritzia Cashmere Crewneck Cardigan", subcategory: "Cardigans" }), 0.75);
  assert.equal(estimateWeight({ title: "Champion Crewneck Sweatshirt" }), 1.25);
});

globalThis.fetch = realFetch;
console.log(`\n${passed} tests passed`);

// ------------------------------------------------------------------ offers inbox matching
{
  const { listingKey, titleMatch, estimateFees } = await import("../src/lib/offer-match");
  assert.equal(listingKey("https://poshmark.com/listing/Aritzia-Cardigan-6730f1c2a9b8e4d5f6a7b8c9?x=1"), "6730f1c2a9b8e4d5f6a7b8c9");
  assert.equal(listingKey("https://www.depop.com/products/vibehuntingsf-aritzia-cardigan/"), "vibehuntingsf-aritzia-cardigan");
  assert.equal(listingKey(null), null);
  assert.ok(titleMatch("Aritzia Cream Cashmere Cardigan", "Aritzia Cream Cashmere Crewneck Cardigan") >= 0.75);
  assert.ok(titleMatch("Levi's 501 Jeans", "Aritzia Cardigan") < 0.75);
  assert.equal(estimateFees("poshmark", 10), 2.95);
  assert.equal(estimateFees("poshmark", 50), 10);
  assert.equal(estimateFees("depop", 40), 1.77);
  const { titleFromSlug } = await import("../src/lib/offer-match");
  assert.equal(titleFromSlug("https://www.depop.com/products/vibehuntingsf-aritzia-cream-cardigan-1a2b/"), "Aritzia Cream Cardigan");
  console.log("ok  - offers inbox matching (9 checks)");
}

// ------------------------------------------------------------------ sales insights
{
  const { buildSalesInsights } = await import("../src/lib/sales-insights");
  const d = (s: string) => new Date(s);
  const out = buildSalesInsights(
    [{ id: 1, itemId: 1, marketplace: "depop", salePrice: 35, fees: 1.6, shippingCost: 0, profit: 25.4, status: "awaiting_shipment", createdAt: d("2026-11-28T12:00:00Z") },
     { id: 2, itemId: 2, marketplace: "poshmark", salePrice: 20, fees: 4, shippingCost: 0, profit: 12, status: "cancelled", createdAt: d("2026-11-28T12:00:00Z") }],
    [{ id: 1, title: "Aritzia Cardigan", brand: "Aritzia", category: "Sweaters", price: 45, cost: 8, createdAt: d("2026-11-20T12:00:00Z") },
     { id: 2, title: "X", brand: null, category: null, price: 20, cost: 4, createdAt: d("2026-11-20T12:00:00Z") }],
    [{ itemId: 1, marketplace: "depop", price: 45, publishedAt: d("2026-11-24T12:00:00Z"), createdAt: d("2026-11-24T12:00:00Z") },
     { itemId: 1, marketplace: "poshmark", price: 48, publishedAt: d("2026-11-24T12:00:00Z"), createdAt: d("2026-11-24T12:00:00Z") }],
  );
  assert.equal(out.rows.length, 1);
  assert.equal(out.rows[0].percentOfList, 78);
  assert.equal(out.rows[0].offerTaken, true);
  assert.equal(out.rows[0].daysToSell, 4);
  assert.deepEqual(out.rows[0].otherSites, ["poshmark"]);
  assert.equal(out.byPriceBand[0].key, "$25–49");
  console.log("ok  - sales insights (6 checks)");
}

// ------------------------------------------------------------------ listing lessons
{
  const { buildLessons } = await import("../src/lib/listing-lessons");
  const d = (s: string) => new Date(s);
  const item = (id: number, m: string | null, photos: number, tags: string[]) => ({ id, brand: "Aritzia", category: "Sweaters", price: 45, status: "sold", createdAt: d("2026-10-01"), measurements: m, photos, hashtags: tags });
  const items = [item(1, "Pit 20", 8, ["#aritzia", "cozy"]), item(2, "Pit 21", 8, ["aritzia"]), item(3, null, 3, [])];
  const sales = [
    { itemId: 1, marketplace: "depop", salePrice: 36, listedPrice: 45, listedAt: d("2026-11-01"), soldAt: d("2026-11-03") },
    { itemId: 2, marketplace: "depop", salePrice: 35, listedPrice: 45, listedAt: d("2026-11-01"), soldAt: d("2026-11-04") },
    { itemId: 3, marketplace: "poshmark", salePrice: 40, listedPrice: 45, listedAt: d("2026-10-01"), soldAt: d("2026-11-10") },
  ];
  const out = buildLessons(items, sales, d("2026-11-28"));
  assert.equal(out.basedOn.sales, 3);
  assert.ok(out.lessons.some((l) => /with measurements sold faster/.test(l)));
  assert.ok(out.lessons.some((l) => /#aritzia/.test(l)));
  assert.ok(out.pricing.some((p) => p.group === "Brand: Aritzia" && p.percentOfAsking === 82));
  assert.ok(buildLessons(items, sales.slice(0, 1)).lessons[0].startsWith("Not enough"));
  console.log("ok  - listing lessons (5 checks)");
}
