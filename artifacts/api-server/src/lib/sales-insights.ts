/**
 * Sales insights: every sale with what it was listed for, what it sold for, where, how fast and
 * what it made, plus the patterns across them (by marketplace, brand, category and price band).
 * Pure: the route loads orders, items and drafts and hands them here.
 */

export type InsightOrder = { id: number; itemId: number; marketplace: string; salePrice: number; fees: number; shippingCost: number; profit: number; status: string; createdAt: Date };
export type InsightItem = { id: number; title: string; brand: string | null; category: string | null; price: number; cost: number; createdAt: Date };
export type InsightDraft = { itemId: number; marketplace: string; price: number; publishedAt: Date | null; createdAt: Date };

export type SaleRow = {
  orderId: number; itemId: number; title: string; brand: string | null; category: string | null; marketplace: string;
  listedPrice: number; soldPrice: number; percentOfList: number | null; offerTaken: boolean;
  fees: number; cost: number; profit: number; daysToSell: number | null; soldAt: string; otherSites: string[];
};
export type Group = { key: string; sales: number; revenue: number; profit: number; avgPercentOfList: number | null; avgDaysToSell: number | null; avgProfit: number };

const round = (n: number, places = 2) => Math.round(n * 10 ** places) / 10 ** places;
const avg = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : null);

export function priceBand(price: number): string {
  if (price < 25) return "Under $25";
  if (price < 50) return "$25–49";
  if (price < 100) return "$50–99";
  return "$100+";
}

function group(rows: SaleRow[], keyOf: (row: SaleRow) => string): Group[] {
  const map = new Map<string, SaleRow[]>();
  for (const row of rows) { const key = keyOf(row) || "Unknown"; map.set(key, [...(map.get(key) ?? []), row]); }
  return [...map.entries()].map(([key, list]) => {
    const pct = avg(list.map((r) => r.percentOfList).filter((v): v is number => v != null));
    const days = avg(list.map((r) => r.daysToSell).filter((v): v is number => v != null));
    const profit = list.reduce((s, r) => s + r.profit, 0);
    return {
      key, sales: list.length, revenue: round(list.reduce((s, r) => s + r.soldPrice, 0)), profit: round(profit),
      avgPercentOfList: pct == null ? null : round(pct, 0), avgDaysToSell: days == null ? null : round(days, 1), avgProfit: round(profit / list.length),
    };
  }).sort((a, b) => b.profit - a.profit || b.sales - a.sales);
}

export function buildSalesInsights(orders: InsightOrder[], items: InsightItem[], drafts: InsightDraft[]) {
  const itemById = new Map(items.map((i) => [i.id, i]));
  const rows: SaleRow[] = [];
  for (const order of orders) {
    if (order.status === "cancelled") continue;
    const item = itemById.get(order.itemId);
    if (!item) continue;
    const itemDrafts = drafts.filter((d) => d.itemId === order.itemId);
    const soldDraft = itemDrafts.find((d) => d.marketplace === order.marketplace);
    const listedPrice = soldDraft?.price || item.price || 0;
    const listedAt = soldDraft?.publishedAt ?? itemDrafts.map((d) => d.publishedAt).filter((d): d is Date => Boolean(d)).sort((a, b) => a.getTime() - b.getTime())[0] ?? item.createdAt;
    const days = listedAt ? Math.max(0, (order.createdAt.getTime() - listedAt.getTime()) / 86_400_000) : null;
    rows.push({
      orderId: order.id, itemId: item.id, title: item.title, brand: item.brand, category: item.category, marketplace: order.marketplace,
      listedPrice: round(listedPrice), soldPrice: round(order.salePrice),
      percentOfList: listedPrice > 0 ? round((order.salePrice / listedPrice) * 100, 0) : null,
      offerTaken: listedPrice > 0 && order.salePrice < listedPrice - 0.5,
      fees: round(order.fees), cost: round(item.cost), profit: round(order.profit),
      daysToSell: days == null ? null : round(days, 1), soldAt: order.createdAt.toISOString(),
      otherSites: [...new Set(itemDrafts.map((d) => d.marketplace).filter((m) => m !== order.marketplace))],
    });
  }
  rows.sort((a, b) => b.soldAt.localeCompare(a.soldAt));
  const pct = avg(rows.map((r) => r.percentOfList).filter((v): v is number => v != null));
  const days = avg(rows.map((r) => r.daysToSell).filter((v): v is number => v != null));
  return {
    rows,
    totals: {
      sales: rows.length,
      revenue: round(rows.reduce((s, r) => s + r.soldPrice, 0)),
      profit: round(rows.reduce((s, r) => s + r.profit, 0)),
      fees: round(rows.reduce((s, r) => s + r.fees, 0)),
      avgPercentOfList: pct == null ? null : round(pct, 0),
      avgDaysToSell: days == null ? null : round(days, 1),
      offersTakenShare: rows.length ? round(rows.filter((r) => r.offerTaken).length / rows.length, 2) : null,
    },
    byMarketplace: group(rows, (r) => r.marketplace),
    byBrand: group(rows, (r) => r.brand ?? ""),
    byCategory: group(rows, (r) => r.category ?? ""),
    byPriceBand: group(rows, (r) => priceBand(r.listedPrice)),
  };
}
