import { and, eq } from "drizzle-orm";
import { db, itemsTable, marketplaceDraftsTable, ordersTable } from "@workspace/db";
import { buildLessons, type LessonItem, type LessonSale, type Lessons } from "./listing-lessons";

/** Loads one seller's items and sales and builds her lessons. */
export async function lessonsForUser(userId: string): Promise<Lessons> {
  const [items, orders, drafts] = await Promise.all([
    db.select().from(itemsTable).where(eq(itemsTable.userId, userId)),
    db.select().from(ordersTable).where(and(eq(ordersTable.userId, userId))),
    db.select({ itemId: marketplaceDraftsTable.itemId, marketplace: marketplaceDraftsTable.marketplace, price: marketplaceDraftsTable.price, publishedAt: marketplaceDraftsTable.publishedAt }).from(marketplaceDraftsTable).where(eq(marketplaceDraftsTable.userId, userId)),
  ]);
  const lessonItems: LessonItem[] = items.map((item) => {
    const copy = ((item.marketplaceDetails as Record<string, unknown>)?.platformCopy ?? {}) as Record<string, { hashtags?: unknown }>;
    const hashtags = [...item.tags, ...Object.values(copy).flatMap((c) => (Array.isArray(c?.hashtags) ? c.hashtags.filter((t): t is string => typeof t === "string") : []))];
    return { id: item.id, brand: item.brand, category: item.category, price: item.price, status: item.status, createdAt: item.createdAt, measurements: item.measurements, photos: item.photos.length, hashtags };
  });
  const sales: LessonSale[] = orders.filter((o) => o.status !== "cancelled").map((o) => {
    const draft = drafts.find((d) => d.itemId === o.itemId && d.marketplace === o.marketplace);
    const item = items.find((i) => i.id === o.itemId);
    return { itemId: o.itemId, marketplace: o.marketplace, salePrice: o.salePrice, listedPrice: draft?.price || item?.price || 0, listedAt: draft?.publishedAt ?? item?.createdAt ?? o.createdAt, soldAt: o.createdAt };
  });
  return buildLessons(lessonItems, sales);
}
