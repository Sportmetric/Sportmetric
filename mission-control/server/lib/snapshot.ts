/**
 * Loads the whole database into memory. The business is small (thousands of rows, not millions),
 * so computing numbers in TypeScript is simpler and easier to change than SQL.
 */
import { db, schema } from "../db/client";

export type ProductRow = typeof schema.products.$inferSelect;
export type ExpenseRow = typeof schema.expenses.$inferSelect;
export type PartnerRow = typeof schema.partners.$inferSelect;
export type PostRow = typeof schema.posts.$inferSelect;
export type ApprovalRow = typeof schema.approvals.$inferSelect;
export type OrderRow = typeof schema.orders.$inferSelect & { items: (typeof schema.orderItems.$inferSelect)[] };
export type FactoryOrderRow = typeof schema.factoryOrders.$inferSelect & { items: (typeof schema.factoryOrderItems.$inferSelect)[] };

export function loadSnapshot() {
  const items = db.select().from(schema.orderItems).all();
  const byOrder = new Map<string, typeof items>();
  for (const i of items) (byOrder.get(i.orderId) ?? byOrder.set(i.orderId, []).get(i.orderId)!).push(i);
  const foItems = db.select().from(schema.factoryOrderItems).all();
  const byFo = new Map<string, typeof foItems>();
  for (const i of foItems) (byFo.get(i.factoryOrderId) ?? byFo.set(i.factoryOrderId, []).get(i.factoryOrderId)!).push(i);

  return {
    products: db.select().from(schema.products).all(),
    stockMovements: db.select().from(schema.stockMovements).all(),
    factoryOrders: db.select().from(schema.factoryOrders).all().map((f) => ({ ...f, items: byFo.get(f.id) ?? [] })) as FactoryOrderRow[],
    orders: db.select().from(schema.orders).all().map((o) => ({ ...o, items: byOrder.get(o.id) ?? [] })) as OrderRow[],
    expenses: db.select().from(schema.expenses).all(),
    partners: db.select().from(schema.partners).all(),
    partnerNotes: db.select().from(schema.partnerNotes).all(),
    posts: db.select().from(schema.posts).all(),
    postMetrics: db.select().from(schema.postMetrics).all(),
    approvals: db.select().from(schema.approvals).all(),
    agentRuns: db.select().from(schema.agentRuns).all(),
  };
}

export type Snapshot = ReturnType<typeof loadSnapshot>;
