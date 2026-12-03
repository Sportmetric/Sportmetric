/**
 * Getting data in: CSV files (orders, expenses, inventory) and a backup from the old
 * Innometrics Control Center (dashboard/ → Settings → Export backup).
 * Adapters (server/adapters) reuse importOrders() so every source ends up in the same tables.
 */
import Papa from "papaparse";
import { eq } from "drizzle-orm";
import { config } from "../../mission.config";
import { todayISO } from "../../shared/dates";
import { db, newId, schema, sqlite } from "../db/client";
import { suggestCategory } from "../agents/treasurer";

export interface ImportResult {
  added: number;
  updated: number;
  skipped: { row: number; reason: string }[];
}

type Row = Record<string, string>;
const parse = (csv: string): Row[] =>
  Papa.parse<Row>(csv.replace(/^﻿/, ""), { header: true, skipEmptyLines: true, transformHeader: (h) => h.trim().toLowerCase().replace(/[\s-]+/g, "_") }).data;
const get = (r: Row, ...keys: string[]) => {
  for (const k of keys) if (r[k] != null && String(r[k]).trim() !== "") return String(r[k]).trim();
  return "";
};
/** "1.234,50 €", "1234.50", "€12" → number */
export const money = (v: string) => {
  let s = v.replace(/[€\s]/g, "");
  if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, "").replace(",", ".");
  else s = s.replace(/,/g, "");
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
};
/** "2026-11-30", "30/11/2026", "30-11-2026" → "2026-11-30" */
export const isoDate = (v: string) => {
  const t = v.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(t)) return t.slice(0, 10);
  const m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/);
  if (m) return `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
  return "";
};
const channelId = (v: string) => {
  const s = v.toLowerCase();
  const hit = config.channels.find((c) => c.id === s || c.label.toLowerCase() === s || s.includes(c.id));
  if (hit) return hit.id;
  if (/direct|eshop|e-shop|site|web/.test(s)) return "website";
  if (/corporate|company|gift/.test(s)) return "b2b";
  if (/store|shop|partner/.test(s)) return "retail";
  return "";
};
const categoryId = (v: string) => {
  const s = v.toLowerCase();
  return config.expenseCategories.find((c) => c.id === s || c.label.toLowerCase() === s)?.id ?? null;
};

export function importOrders(csv: string, source = "csv"): ImportResult {
  const rows = parse(csv);
  const res: ImportResult = { added: 0, updated: 0, skipped: [] };
  const products = db.select().from(schema.products).all();
  const bySku = new Map(products.map((p) => [p.sku.toLowerCase(), p]));
  const byEan = new Map(products.filter((p) => p.ean).map((p) => [p.ean, p]));
  const groups = new Map<string, { row: number; r: Row }[]>();
  rows.forEach((r, i) => {
    const key = get(r, "order_number", "order", "number", "order_id") || `row-${i}`;
    (groups.get(key) ?? groups.set(key, []).get(key)!).push({ row: i + 2, r });
  });
  sqlite.transaction(() => {
    for (const [number, lines] of groups) {
      const first = lines[0].r;
      const date = isoDate(get(first, "date", "order_date"));
      const channel = channelId(get(first, "channel", "source")) || "website";
      if (!date) {
        res.skipped.push({ row: lines[0].row, reason: "missing or unreadable date" });
        continue;
      }
      const items: { productId: string; qty: number; unitPrice: number }[] = [];
      for (const { row, r } of lines) {
        const code = get(r, "sku", "ean", "product");
        const p = bySku.get(code.toLowerCase()) ?? byEan.get(code);
        const qty = Number(get(r, "qty", "quantity", "units") || "1");
        const unitPrice = money(get(r, "unit_price", "price", "amount"));
        if (!p) res.skipped.push({ row, reason: `unknown SKU/EAN "${code}" (add it in the Warehouse first)` });
        else if (!Number.isFinite(unitPrice)) res.skipped.push({ row, reason: "missing unit_price" });
        else items.push({ productId: p.id, qty, unitPrice });
      }
      if (!items.length) continue;
      const existing = db.select().from(schema.orders).where(eq(schema.orders.number, number)).get();
      const id = existing?.id ?? newId("o");
      const values = {
        id,
        number: number.startsWith("row-") ? `CSV-${id.slice(-6)}` : number,
        date,
        channel,
        customer: get(first, "customer", "name", "client"),
        status: (get(first, "status") || "paid").toLowerCase(),
        shippingCost: money(get(first, "shipping_cost", "shipping") || "0") || 0,
        source,
      };
      if (existing) {
        db.update(schema.orders).set(values).where(eq(schema.orders.id, id)).run();
        db.delete(schema.orderItems).where(eq(schema.orderItems.orderId, id)).run();
        res.updated++;
      } else {
        db.insert(schema.orders).values(values).run();
        res.added++;
      }
      for (const i of items) db.insert(schema.orderItems).values({ id: newId("oi"), orderId: id, ...i }).run();
    }
  })();
  return res;
}

export function importExpenses(csv: string): ImportResult {
  const res: ImportResult = { added: 0, updated: 0, skipped: [] };
  sqlite.transaction(() => {
    parse(csv).forEach((r, i) => {
      const date = isoDate(get(r, "date"));
      const amount = money(get(r, "amount", "total", "cost"));
      if (!date || !Number.isFinite(amount)) return res.skipped.push({ row: i + 2, reason: "needs a date and an amount" });
      const cat = get(r, "category");
      db.insert(schema.expenses)
        .values({ id: newId("x"), date, amount, supplier: get(r, "supplier", "vendor"), description: get(r, "description", "details", "note"), category: cat ? categoryId(cat) : null, reviewed: false, source: "csv" })
        .run();
      res.added++;
    });
  })();
  return res;
}

/** Inventory CSV: creates/updates SKUs. A "stock" column sets the current count (an adjustment is recorded). */
export function importInventory(csv: string): ImportResult {
  const res: ImportResult = { added: 0, updated: 0, skipped: [] };
  const today = todayISO();
  sqlite.transaction(() => {
    parse(csv).forEach((r, i) => {
      const sku = get(r, "sku");
      if (!sku) return res.skipped.push({ row: i + 2, reason: "missing sku" });
      const num = (k: string[]) => {
        const v = get(r, ...k);
        return v === "" ? undefined : money(v);
      };
      const existing = db.select().from(schema.products).where(eq(schema.products.sku, sku)).get();
      const fields = Object.fromEntries(
        Object.entries({
          model: get(r, "model", "name") || undefined,
          color: get(r, "color", "colour", "variant") || undefined,
          category: get(r, "category") || undefined,
          ean: get(r, "ean", "barcode") || undefined,
          unitCost: num(["unit_cost", "cost"]),
          price: num(["price", "selling_price", "retail_price"]),
          wholesalePrice: num(["wholesale_price", "wholesale"]),
          lowStockThreshold: num(["low_stock_threshold", "threshold"]),
        }).filter(([, v]) => v !== undefined),
      );
      let id = existing?.id;
      if (existing) {
        db.update(schema.products).set(fields).where(eq(schema.products.id, existing.id)).run();
        res.updated++;
      } else {
        id = newId("p");
        db.insert(schema.products).values({ id, sku, model: (fields.model as string) ?? sku, ...fields }).run();
        res.added++;
      }
      const target = num(["stock", "qty", "quantity", "on_hand"]);
      if (target !== undefined && id) {
        const cur = currentStock(id);
        if (cur !== target) db.insert(schema.stockMovements).values({ id: newId("sm"), productId: id, date: today, qty: target - cur, kind: "count", note: "Stock count from CSV import" }).run();
      }
    });
  })();
  return res;
}

export function currentStock(productId: string) {
  const r = sqlite
    .prepare(
      `SELECT COALESCE((SELECT SUM(qty) FROM stock_movements WHERE product_id = ?), 0)
            - COALESCE((SELECT SUM(oi.qty) FROM order_items oi JOIN orders o ON o.id = oi.order_id WHERE oi.product_id = ? AND o.status NOT IN ('cancelled','returned')), 0) AS q`,
    )
    .get(productId, productId) as { q: number };
  return r.q;
}

/** Companies / partners CSV: name, contact_name, email, phone, city, type, stage, next_action. Matched by name. */
export function importPartners(csv: string): ImportResult {
  const res: ImportResult = { added: 0, updated: 0, skipped: [] };
  const all = db.select().from(schema.partners).all();
  const types = config.partners.types as readonly string[];
  const stages = config.partners.stages as readonly string[];
  sqlite.transaction(() => {
    parse(csv).forEach((r, i) => {
      const name = get(r, "name", "company", "εταιρεία", "επωνυμία");
      if (!name) return res.skipped.push({ row: i + 2, reason: "missing name" });
      const t = get(r, "type");
      const st = get(r, "stage");
      const fields = Object.fromEntries(
        Object.entries({
          contactName: get(r, "contact_name", "contact", "υπεύθυνος") || undefined,
          email: get(r, "email") || undefined,
          phone: get(r, "phone", "τηλέφωνο") || undefined,
          city: get(r, "city", "πόλη") || undefined,
          nextAction: get(r, "next_action", "note", "notes") || undefined,
          type: types.find((x) => x.toLowerCase() === t.toLowerCase()),
          stage: stages.find((x) => x.toLowerCase() === st.toLowerCase()),
        }).filter(([, v]) => v !== undefined),
      );
      const existing = all.find((p) => p.name.toLowerCase() === name.toLowerCase());
      if (existing) {
        db.update(schema.partners).set(fields).where(eq(schema.partners.id, existing.id)).run();
        res.updated++;
      } else {
        db.insert(schema.partners).values({ id: newId("pt"), name, type: "Corporate", stage: "Lead", ...fields }).run();
        res.added++;
      }
    });
  })();
  return res;
}

/** Old Control Center backup (JSON in its `Database` shape). Re-importing the same file updates rows instead of duplicating. */
export function importControlCenterBackup(raw: any): Record<string, number> {
  if (!raw || !Array.isArray(raw.products) || !Array.isArray(raw.orders)) throw new Error("This doesn't look like a Control Center backup (no products/orders).");
  const cid = (id: string) => `cc_${id}`;
  const counts: Record<string, number> = {};
  const inc = (k: string) => (counts[k] = (counts[k] || 0) + 1);
  const channel: Record<string, string> = { Skroutz: "skroutz", Retail: "retail", B2B: "b2b", Direct: "website" };
  const expCat: Record<string, string> = { Skroutz: "skroutz_fees", GS1: "gs1", "Epsilon Net": "software", Marketing: "promotion", Merchandise: "stock", Shipping: "shipping", Packaging: "packaging", Events: "travel", Other: "other" };
  const stage: Record<string, string> = { Lead: "Lead", Contacted: "Contacted", Meeting: "Meeting", Negotiation: "Proposal", Active: "Won" };
  const ptype = (t: string) => (t === "Corporate" ? "Corporate" : "Retailer");
  const foStatus: Record<string, string> = { Ordered: "ordered", "In production": "in_production", "In transit": "in_transit", Customs: "in_transit", Arrived: "arrived" };
  const contentStatus: Record<string, string> = { Planned: "idea", "In progress": "editing", Published: "posted" };
  const up = <T extends { id: string }>(table: any, values: T) => db.insert(table).values(values).onConflictDoUpdate({ target: table.id, set: values }).run();

  sqlite.transaction(() => {
    for (const p of raw.products) {
      const clash = db.select().from(schema.products).where(eq(schema.products.sku, p.sku)).get();
      if (clash && clash.id !== cid(p.id)) db.update(schema.products).set({ sku: `${clash.sku}-old-${clash.id.slice(-4)}`, active: false }).where(eq(schema.products.id, clash.id)).run();
      up(schema.products, { id: cid(p.id), sku: p.sku, model: p.model, color: p.variant ?? "", category: p.category ?? "glasses", ean: p.ean ?? "", unitCost: p.cost, price: p.skroutzPrice ?? p.retailPrice, wholesalePrice: p.wholesalePrice, lowStockThreshold: null, active: true, isDemo: false });
      inc("products");
    }
    for (const m of raw.stockMovements ?? []) {
      up(schema.stockMovements, { id: cid(m.id), productId: cid(m.productId), date: m.date, qty: m.qty, kind: m.type === "purchase" ? "purchase" : "adjustment", unitCost: m.unitCost ?? null, note: m.note ?? "", isDemo: false });
      inc("stock movements");
    }
    for (const s of raw.shipments ?? []) {
      up(schema.factoryOrders, { id: cid(s.id), reference: s.reference, supplier: s.supplier ?? "", orderedOn: s.orderedOn, eta: s.eta, status: foStatus[s.status] ?? "ordered", freightCost: s.freightCost ?? 0, note: "", createdBy: "me", isDemo: false });
      db.delete(schema.factoryOrderItems).where(eq(schema.factoryOrderItems.factoryOrderId, cid(s.id))).run();
      s.items.forEach((i: any, n: number) => db.insert(schema.factoryOrderItems).values({ id: `${cid(s.id)}_${n}`, factoryOrderId: cid(s.id), productId: cid(i.productId), qty: i.qty, unitCost: i.unitCost ?? null }).run());
      inc("factory orders");
    }
    for (const o of raw.orders) {
      up(schema.orders, { id: cid(o.id), number: o.number, date: o.date, channel: channel[o.channel] ?? "website", customer: o.customer ?? "", status: String(o.status).toLowerCase(), shippingCost: o.shippingCost ?? 0, partnerId: o.partnerId ? cid(o.partnerId) : null, notes: o.notes ?? "", source: "control-center", isDemo: false });
      db.delete(schema.orderItems).where(eq(schema.orderItems.orderId, cid(o.id))).run();
      o.items.forEach((i: any, n: number) => db.insert(schema.orderItems).values({ id: `${cid(o.id)}_${n}`, orderId: cid(o.id), productId: cid(i.productId), qty: i.qty, unitPrice: i.unitPrice }).run());
      inc("orders");
    }
    for (const e of raw.expenses ?? []) {
      up(schema.expenses, { id: cid(e.id), date: e.date, category: expCat[e.category] ?? suggestCategory(e.supplier ?? "", e.description ?? ""), description: e.description ?? "", supplier: e.supplier ?? "", amount: e.amount, productId: null, reviewed: true, source: "control-center", isDemo: false });
      inc("expenses");
    }
    for (const p of raw.partners ?? []) {
      up(schema.partners, { id: cid(p.id), name: p.name, type: ptype(p.type), stage: stage[p.stage] ?? "Lead", city: p.city ?? "", contactName: p.contactName ?? "", email: p.email ?? "", phone: p.phone ?? "", nextFollowUp: p.nextFollowUp ?? null, nextAction: p.nextAction ?? "", isDemo: false });
      const notes = [...(p.notes ? [{ id: "notes", date: todayISO(), kind: "note", text: p.notes }] : []), ...(p.activities ?? [])];
      for (const a of notes) up(schema.partnerNotes, { id: `${cid(p.id)}_${a.id}`, partnerId: cid(p.id), date: a.date, kind: a.kind ?? "note", text: a.text, isDemo: false });
      inc("partners");
    }
    for (const c of raw.content ?? []) {
      if (c.platform !== "Instagram" && c.platform !== "TikTok") continue;
      up(schema.posts, { id: cid(c.id), platform: c.platform, date: c.date, title: c.title, caption: "", status: contentStatus[c.status] ?? "idea", productId: c.productId ? cid(c.productId) : null, createdBy: "me", isDemo: false });
      inc("posts");
    }
  })();
  return counts;
}
