/**
 * Listing lessons: what Shay's own sales say about listing better. Compares sold listings (how fast,
 * how close to asking) with what they had (measurements, photos, hashtags, price) and with items that
 * are not selling. Pure; the DB loader is lessonsForUser in listing-lessons-db.ts. Lessons only appear once there is
 * enough data, and each says what it is based on, so nothing is a guess dressed as a fact.
 */

export type LessonItem = {
  id: number; brand: string | null; category: string | null; price: number; status: string; createdAt: Date;
  measurements: string | null; photos: number; hashtags: string[];
};
export type LessonSale = { itemId: number; marketplace: string; salePrice: number; listedPrice: number; listedAt: Date; soldAt: Date };
export type Lessons = { basedOn: { sales: number; unsold: number }; lessons: string[]; pricing: { group: string; percentOfAsking: number; sales: number }[] };

const days = (a: Date, b: Date) => Math.max(0, (b.getTime() - a.getTime()) / 86_400_000);
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const MIN_SALES = 3;

export function buildLessons(items: LessonItem[], sales: LessonSale[], now = new Date()): Lessons {
  const byId = new Map(items.map((i) => [i.id, i]));
  const sold = sales.map((s) => ({ sale: s, item: byId.get(s.itemId) })).filter((x): x is { sale: LessonSale; item: LessonItem } => Boolean(x.item));
  const unsold = items.filter((i) => i.status !== "sold" && i.status !== "archived" && days(i.createdAt, now) >= 30);
  const out: Lessons = { basedOn: { sales: sold.length, unsold: unsold.length }, lessons: [], pricing: [] };
  if (sold.length < MIN_SALES) {
    out.lessons.push(`Not enough sales yet to learn from (${sold.length} so far; lessons start at ${MIN_SALES}).`);
    return out;
  }
  const speed = sold.map((x) => ({ ...x, d: days(x.sale.listedAt, x.sale.soldAt), pct: x.sale.listedPrice > 0 ? x.sale.salePrice / x.sale.listedPrice : 1 }));

  // Measurements
  const withM = speed.filter((x) => x.item.measurements?.trim());
  const withoutM = speed.filter((x) => !x.item.measurements?.trim());
  if (withM.length && withoutM.length) {
    const a = mean(withM.map((x) => x.d)); const b = mean(withoutM.map((x) => x.d));
    if (Math.abs(a - b) >= 2) out.lessons.push(`Listings ${a < b ? "with" : "without"} measurements sold faster (${Math.round(Math.min(a, b))} vs ${Math.round(Math.max(a, b))} days, ${sold.length} sales). ${a < b ? "Add measurements when you can." : ""}`.trim());
  }

  // Photos
  const fast = speed.filter((x) => x.d <= 7);
  const slow = [...speed.filter((x) => x.d > 21).map((x) => x.item), ...unsold];
  if (fast.length >= 2 && slow.length >= 2) {
    const f = mean(fast.map((x) => x.item.photos)); const s = mean(slow.map((i) => i.photos));
    if (f - s >= 1.5) out.lessons.push(`Items that sold within a week had about ${Math.round(f)} photos; slow or unsold ones about ${Math.round(s)}. More angles seem to help.`);
  }

  // Pricing: how close to asking, overall and by brand / category
  const overall = mean(speed.map((x) => x.pct));
  out.lessons.push(`Your sales land at about ${Math.round(overall * 100)}% of the asking price on average${overall < 0.9 ? `: list about ${Math.round((1 / overall - 1) * 100)}% above the price you actually want so offers land on it.` : "."}`);
  const groups = new Map<string, number[]>();
  for (const x of speed) for (const key of [x.item.brand && `Brand: ${x.item.brand}`, x.item.category && `Category: ${x.item.category}`].filter(Boolean) as string[]) groups.set(key, [...(groups.get(key) ?? []), x.pct]);
  out.pricing = [...groups.entries()].filter(([, v]) => v.length >= 2).map(([group, v]) => ({ group, percentOfAsking: Math.round(mean(v) * 100), sales: v.length })).sort((a, b) => b.sales - a.sales).slice(0, 8);
  const quickFull = speed.filter((x) => x.d <= 3 && x.pct >= 0.99);
  if (quickFull.length >= 2) out.lessons.push(`${quickFull.length} items sold at full price within 3 days. Those may have been priced low; check comps before pricing similar ones.`);

  // Hashtags seen on several sold listings
  const counts = new Map<string, number>();
  for (const x of speed) for (const tag of new Set(x.item.hashtags.map((t) => t.toLowerCase().replace(/^#/, "")))) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  const common = [...counts.entries()].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([t]) => `#${t}`);
  if (common.length) out.lessons.push(`Hashtags on several of your sold listings: ${common.join(" ")}. Use them when they honestly fit.`);

  // Stale inventory
  if (unsold.length >= 3) out.lessons.push(`${unsold.length} listings have gone 30+ days without selling. Consider a 10–15% price drop, new cover photo, or offers to likers on those.`);
  return out;
}
