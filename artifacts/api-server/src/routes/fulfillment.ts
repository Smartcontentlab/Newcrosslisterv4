/**
 * Fulfillment board: every sale moves Sold -> Pulled -> Packed -> Label printed -> Shipped.
 *   GET  /fulfillment                     cards for open orders (and ones shipped in the last 7 days)
 *   POST /fulfillment/:orderId/stage      { stage } moves a card; "shipped" marks the order shipped
 * Stages are stored on the order's shipping checklist (older checklists with extra steps still work).
 */
import { Router, type IRouter } from "express";
import { and, eq, gte, inArray, or } from "drizzle-orm";
import { z } from "zod";
import { db, itemsTable, marketplaceDraftsTable, ordersTable, shippingTasksTable } from "@workspace/db";
import { getAuthenticatedUser } from "../lib/auth";
import { DEFAULT_SHIPPING_STEPS } from "./orders";

const router: IRouter = Router();
export const STAGES = ["sold", "pulled", "packed", "printed", "shipped"] as const;
type Stage = (typeof STAGES)[number];
type Step = { key: string; label: string; completed: boolean; completedAt: string | null };
/** Which checklist step finishes each stage. */
const STEP_FOR: Record<Exclude<Stage, "sold">, string> = { pulled: "locate", packed: "package", printed: "print_label", shipped: "mark_shipped" };

export function stageOf(steps: Step[], orderStatus: string): Stage {
  if (["shipped", "delivered"].includes(orderStatus)) return "shipped";
  const done = (key: string) => steps.some((s) => s.key === key && s.completed);
  if (done("mark_shipped") || done("ship")) return "shipped";
  if (done("print_label")) return "printed";
  if (done("package")) return "packed";
  if (done("locate")) return "pulled";
  return "sold";
}

router.get("/fulfillment", async (_request, response): Promise<void> => {
  const userId = getAuthenticatedUser(response).id;
  const weekAgo = new Date(Date.now() - 7 * 86_400_000);
  const orders = await db.select().from(ordersTable).where(and(eq(ordersTable.userId, userId), or(
    inArray(ordersTable.status, ["pending", "awaiting_shipment"]),
    and(inArray(ordersTable.status, ["shipped", "delivered"]), gte(ordersTable.createdAt, weekAgo)),
  )));
  if (!orders.length) { response.json([]); return; }
  const itemIds = [...new Set(orders.map((o) => o.itemId))];
  const [items, drafts, tasks] = await Promise.all([
    db.select({ id: itemsTable.id, title: itemsTable.title, price: itemsTable.price, cost: itemsTable.cost, sku: itemsTable.sku }).from(itemsTable).where(and(eq(itemsTable.userId, userId), inArray(itemsTable.id, itemIds))),
    db.select({ itemId: marketplaceDraftsTable.itemId, marketplace: marketplaceDraftsTable.marketplace, price: marketplaceDraftsTable.price }).from(marketplaceDraftsTable).where(and(eq(marketplaceDraftsTable.userId, userId), inArray(marketplaceDraftsTable.itemId, itemIds))),
    db.select().from(shippingTasksTable).where(and(eq(shippingTasksTable.userId, userId), inArray(shippingTasksTable.orderId, orders.map((o) => o.id)))),
  ]);
  response.json(orders.map((order) => {
    const item = items.find((i) => i.id === order.itemId);
    const listed = drafts.find((d) => d.itemId === order.itemId && d.marketplace === order.marketplace)?.price || item?.price || 0;
    const task = tasks.find((t) => t.orderId === order.id);
    return {
      orderId: order.id, taskId: task?.id ?? null, itemTitle: item?.title ?? "Item", sku: item?.sku ?? null,
      marketplace: order.marketplace, buyer: order.buyerName, soldFor: order.salePrice, listedAt: listed,
      percentOfList: listed > 0 ? Math.round((order.salePrice / listed) * 100) : null,
      profit: order.profit, soldAt: order.createdAt, trackingNumber: order.trackingNumber,
      stage: stageOf((task?.steps as Step[]) ?? [], order.status),
    };
  }).sort((a, b) => new Date(a.soldAt).getTime() - new Date(b.soldAt).getTime()));
});

router.post("/fulfillment/:orderId/stage", async (request, response): Promise<void> => {
  const orderId = Number(request.params.orderId);
  const body = z.object({ stage: z.enum(STAGES) }).safeParse(request.body);
  if (!Number.isInteger(orderId) || !body.success) { response.status(400).json({ error: "Send a stage: sold, pulled, packed, printed or shipped." }); return; }
  const userId = getAuthenticatedUser(response).id;
  const [order] = await db.select().from(ordersTable).where(and(eq(ordersTable.id, orderId), eq(ordersTable.userId, userId)));
  if (!order) { response.status(404).json({ error: "Order not found" }); return; }
  let [task] = await db.select().from(shippingTasksTable).where(and(eq(shippingTasksTable.orderId, orderId), eq(shippingTasksTable.userId, userId)));
  if (!task) [task] = await db.insert(shippingTasksTable).values({ userId, orderId, steps: DEFAULT_SHIPPING_STEPS }).returning();
  const target = STAGES.indexOf(body.data.stage);
  const now = new Date().toISOString();
  let steps = [...(task.steps as Step[])];
  for (const key of Object.values(STEP_FOR)) if (!steps.some((s) => s.key === key)) steps.push({ key, label: key, completed: false, completedAt: null });
  steps = steps.map((step) => {
    const stage = (Object.entries(STEP_FOR).find(([, key]) => key === step.key)?.[0] ?? null) as Stage | null;
    if (!stage) return step.key === "ship" ? { ...step, completed: target >= 4, completedAt: target >= 4 ? step.completedAt ?? now : null } : step;
    const on = STAGES.indexOf(stage) <= target;
    return { ...step, completed: on, completedAt: on ? step.completedAt ?? now : null };
  });
  await db.update(shippingTasksTable).set({ steps }).where(eq(shippingTasksTable.id, task.id));
  const status = target >= 4 ? "shipped" : order.status === "shipped" ? "awaiting_shipment" : order.status;
  if (status !== order.status) await db.update(ordersTable).set({ status }).where(eq(ordersTable.id, orderId));
  response.json({ ok: true, stage: body.data.stage });
});

export default router;
