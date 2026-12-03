/**
 * What happens when you press Approve. Only changes inside this app's own database:
 * nothing is sent, posted or ordered. (When a real Gmail/Skroutz adapter is connected,
 * this is the one place to call it, because Approve is your explicit OK.)
 */
import { eq } from "drizzle-orm";
import { addDays, todayISO } from "../../shared/dates";
import { config } from "../../mission.config";
import { db, newId, schema } from "../db/client";
import type { ApprovalRow } from "../lib/snapshot";

export function applyApproval(a: ApprovalRow, edits: { body?: string; payload?: Record<string, unknown> } = {}) {
  const p = { ...JSON.parse(a.payload || "{}"), ...(edits.payload ?? {}) } as Record<string, any>;
  const today = todayISO();
  switch (a.kind) {
    case "expense_category":
      db.update(schema.expenses).set({ category: p.category, reviewed: true }).where(eq(schema.expenses.id, p.expenseId)).run();
      return "Category saved";
    case "expense_flag":
      db.update(schema.expenses).set({ reviewed: true }).where(eq(schema.expenses.id, p.expenseId)).run();
      return "Marked as checked";
    case "reorder": {
      const product = db.select().from(schema.products).where(eq(schema.products.id, p.productId)).get();
      const id = newId("fo");
      db.insert(schema.factoryOrders).values({ id, reference: `DRAFT-${product?.sku ?? "SKU"}`, supplier: "", status: "draft", createdBy: "quartermaster", note: "Approved reorder suggestion. Place it with the factory yourself, then set the status to Ordered.", isDemo: a.isDemo }).run();
      db.insert(schema.factoryOrderItems).values({ id: newId("foi"), factoryOrderId: id, productId: p.productId, qty: Number(p.qty), unitCost: p.unitCost ?? null }).run();
      return "Draft factory order added to the Warehouse";
    }
    case "email": {
      db.insert(schema.partnerNotes).values({ id: newId("pn"), partnerId: p.partnerId, date: today, kind: "email", text: `Follow-up email approved: "${p.subject}". Not sent automatically; copy it into your mail app.`, isDemo: a.isDemo }).run();
      db.update(schema.partners).set({ nextFollowUp: addDays(today, 7) }).where(eq(schema.partners.id, p.partnerId)).run();
      return "Logged on the partner; next follow-up moved to a week from today";
    }
    case "outreach": {
      db.insert(schema.partnerNotes).values({ id: newId("pn"), partnerId: p.partnerId, date: today, kind: "email", text: `Intro email approved: "${p.subject}". Not sent automatically; copy it into your mail app.`, isDemo: a.isDemo }).run();
      db.update(schema.partners).set({ stage: "Contacted", nextFollowUp: addDays(today, config.outreach.followUpAfterDays), nextAction: "Follow up on the intro email" }).where(eq(schema.partners.id, p.partnerId)).run();
      return `Logged; the company moved to Contacted and the Diplomat follows up in ${config.outreach.followUpAfterDays} days`;
    }
    case "caption":
      db.insert(schema.posts).values({ id: newId("post"), platform: p.platform ?? "Instagram", title: p.title, caption: p.caption ?? "", status: "idea", productId: p.productId ?? null, createdBy: "storyteller", isDemo: a.isDemo }).run();
      return "Added to the Content Studio as an idea";
    default:
      return "Noted";
  }
}
