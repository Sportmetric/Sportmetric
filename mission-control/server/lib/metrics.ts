/**
 * Business numbers. Ported from dashboard/src/lib/calc.ts (same formulas).
 *
 * Profit per order (prices incl. VAT):
 *   net revenue  = gross / (1 + VAT)
 *   Skroutz fee  = gross × commission / (1 + VAT)          (Skroutz orders only)
 *   product cost = Σ qty × average purchase cost of the SKU
 *   profit       = net revenue − Skroutz fee − product cost − shipping
 * Net profit for a period = order profit − operating expenses (all expenses except stock purchases).
 */
import { config, isStockPurchase } from "../../mission.config";
import { addDays, daysBetween, lastMonths, monthKey, todayISO } from "../../shared/dates";
import type { Snapshot, OrderRow, ProductRow } from "./snapshot";

export const COUNTED = (o: OrderRow) => o.status !== "cancelled" && o.status !== "returned";
export const orderGross = (o: OrderRow) => o.items.reduce((s, i) => s + i.qty * i.unitPrice, 0);
export const orderUnits = (o: OrderRow) => o.items.reduce((s, i) => s + i.qty, 0);
export const productName = (p?: ProductRow) => (p ? `${p.model}${p.color ? ` · ${p.color}` : ""}` : "Unknown product");

export function unitCosts(s: Snapshot): Record<string, number | null> {
  const acc: Record<string, { q: number; c: number }> = {};
  for (const m of s.stockMovements) {
    if (m.kind === "purchase" && m.unitCost != null && m.qty > 0) {
      const a = (acc[m.productId] ||= { q: 0, c: 0 });
      a.q += m.qty;
      a.c += m.qty * m.unitCost;
    }
  }
  const out: Record<string, number | null> = {};
  for (const p of s.products) {
    const a = acc[p.id];
    out[p.id] = a && a.q ? a.c / a.q : p.unitCost;
  }
  return out;
}

export function orderEconomics(o: OrderRow, costs: Record<string, number | null>) {
  const vat = config.company.vatRate;
  const gross = orderGross(o);
  const net = gross / (1 + vat);
  const fee = o.channel === "skroutz" ? (gross * config.company.skroutzCommission) / (1 + vat) : 0;
  const productCost = o.items.reduce((sum, i) => sum + i.qty * (costs[i.productId] ?? 0), 0);
  const profit = net - fee - productCost - (o.shippingCost || 0);
  return { gross, net, fee, productCost, profit, margin: net ? profit / net : null };
}

export interface StockInfo {
  qty: number;
  sold: number;
  incoming: number;
  nextEta: string | null;
  threshold: number;
  state: "out" | "low" | "ok";
  dailyRate: number;
}

export function stockLevels(s: Snapshot, today = todayISO()): Record<string, StockInfo> {
  const out: Record<string, StockInfo> = {};
  const since = addDays(today, -config.inventory.salesWindowDays);
  for (const p of s.products)
    out[p.id] = { qty: 0, sold: 0, incoming: 0, nextEta: null, threshold: p.lowStockThreshold ?? config.inventory.lowStockThreshold, state: "ok", dailyRate: 0 };
  for (const m of s.stockMovements) if (out[m.productId]) out[m.productId].qty += m.qty;
  for (const o of s.orders) {
    if (!COUNTED(o)) continue;
    for (const i of o.items) {
      const st = out[i.productId];
      if (!st) continue;
      st.qty -= i.qty;
      st.sold += i.qty;
      if (o.date >= since) st.dailyRate += i.qty / config.inventory.salesWindowDays;
    }
  }
  for (const fo of s.factoryOrders) {
    if (fo.status === "arrived" || fo.status === "draft") continue;
    for (const i of fo.items) {
      const st = out[i.productId];
      if (!st) continue;
      st.incoming += i.qty;
      if (fo.eta && (!st.nextEta || fo.eta < st.nextEta)) st.nextEta = fo.eta;
    }
  }
  for (const st of Object.values(out)) st.state = st.qty <= 0 ? "out" : st.qty <= st.threshold ? "low" : "ok";
  return out;
}

export interface MonthRow {
  month: string;
  revenue: number;
  netRevenue: number;
  orderProfit: number;
  spend: number;
  opex: number;
  netProfit: number;
  orders: number;
  units: number;
  byChannel: Record<string, number>;
}

export function monthlyRows(s: Snapshot, months: string[]): MonthRow[] {
  const costs = unitCosts(s);
  const rows: Record<string, MonthRow> = {};
  for (const m of months)
    rows[m] = { month: m, revenue: 0, netRevenue: 0, orderProfit: 0, spend: 0, opex: 0, netProfit: 0, orders: 0, units: 0, byChannel: Object.fromEntries(config.channels.map((c) => [c.id, 0])) };
  for (const o of s.orders) {
    const r = rows[monthKey(o.date)];
    if (!r || !COUNTED(o)) continue;
    const e = orderEconomics(o, costs);
    r.revenue += e.gross;
    r.netRevenue += e.net;
    r.orderProfit += e.profit;
    r.orders += 1;
    r.units += orderUnits(o);
    r.byChannel[o.channel] = (r.byChannel[o.channel] || 0) + e.gross;
  }
  for (const x of s.expenses) {
    const r = rows[monthKey(x.date)];
    if (!r) continue;
    r.spend += x.amount;
    if (!isStockPurchase(x.category)) r.opex += x.amount;
  }
  for (const r of Object.values(rows)) r.netProfit = r.orderProfit - r.opex;
  return months.map((m) => rows[m]);
}

/** Revenue, units, cost and profit per product for orders on or after `since`. */
export function productPerformance(s: Snapshot, since: string) {
  const costs = unitCosts(s);
  const vat = config.company.vatRate;
  const map: Record<string, { productId: string; units: number; revenue: number; net: number; cost: number; profit: number }> = {};
  for (const o of s.orders) {
    if (!COUNTED(o) || o.date < since) continue;
    for (const i of o.items) {
      const r = (map[i.productId] ||= { productId: i.productId, units: 0, revenue: 0, net: 0, cost: 0, profit: 0 });
      const gross = i.qty * i.unitPrice;
      const net = gross / (1 + vat);
      const fee = o.channel === "skroutz" ? (gross * config.company.skroutzCommission) / (1 + vat) : 0;
      const cost = i.qty * (costs[i.productId] ?? 0);
      r.units += i.qty;
      r.revenue += gross;
      r.net += net;
      r.cost += cost;
      r.profit += net - fee - cost;
    }
  }
  return Object.values(map)
    .map((r) => ({ ...r, name: productName(s.products.find((p) => p.id === r.productId)), margin: r.net ? r.profit / r.net : null }))
    .sort((a, b) => b.revenue - a.revenue);
}

export type Urgency = "red" | "amber" | "blue";
export interface AttentionItem {
  id: string;
  urgency: Urgency;
  title: string;
  detail: string;
  room: string;
}

export function attentionItems(s: Snapshot, today = todayISO()): AttentionItem[] {
  const items: AttentionItem[] = [];
  const stock = stockLevels(s, today);
  for (const p of s.products) {
    const st = stock[p.id];
    if (!p.active || st.state === "ok") continue;
    items.push({
      id: "stock-" + p.id,
      urgency: st.state === "out" ? "red" : "amber",
      title: `${productName(p)} ${st.state === "out" ? "is out of stock" : "is running low"}`,
      detail: `${st.qty} left${st.incoming ? ` · ${st.incoming} incoming` : ""}`,
      room: "warehouse",
    });
  }
  for (const p of s.partners) {
    if (!p.nextFollowUp || p.nextFollowUp > today || p.stage === "Lost") continue;
    const late = daysBetween(p.nextFollowUp, today);
    items.push({
      id: "fu-" + p.id,
      urgency: late > 0 ? "red" : "amber",
      title: `Follow up with ${p.name}`,
      detail: `${p.nextAction || "Follow-up due"} · ${late > 0 ? `${late}d overdue` : "today"}`,
      room: "partners",
    });
  }
  const pending = s.approvals.filter((a) => a.status === "pending").length;
  if (pending) items.push({ id: "approvals", urgency: "amber", title: `${pending} item${pending > 1 ? "s" : ""} waiting for your OK`, detail: "Drafts from the crew", room: "approvals" });
  for (const o of s.orders)
    if (o.status === "pending" && daysBetween(o.date, today) >= 2)
      items.push({ id: "ord-" + o.id, urgency: "amber", title: `Order ${o.number} still pending`, detail: `${o.customer} · ${daysBetween(o.date, today)}d`, room: "revenue" });
  for (const fo of s.factoryOrders)
    if (fo.status !== "arrived" && fo.status !== "draft" && fo.eta && fo.eta <= addDays(today, 3))
      items.push({ id: "fo-" + fo.id, urgency: "blue", title: `Factory order ${fo.reference} arriving`, detail: `ETA ${fo.eta}`, room: "warehouse" });
  const uncategorised = s.expenses.filter((e) => !e.category).length;
  if (uncategorised) items.push({ id: "uncat", urgency: "blue", title: `${uncategorised} expense${uncategorised > 1 ? "s" : ""} without a category`, detail: "The Treasurer will suggest one", room: "treasury" });
  for (const p of s.posts)
    if (p.status === "scheduled" && p.date === today) items.push({ id: "post-" + p.id, urgency: "blue", title: `Post today: ${p.title}`, detail: p.platform, room: "content" });
  const order: Record<Urgency, number> = { red: 0, amber: 1, blue: 2 };
  return items.sort((a, b) => order[a.urgency] - order[b.urgency]);
}

export function topBar(s: Snapshot, today = todayISO()) {
  const [month] = monthlyRows(s, lastMonths(1, today));
  const stock = stockLevels(s, today);
  return {
    revenue: month.revenue,
    spend: month.spend,
    netProfit: month.netProfit,
    ordersToday: s.orders.filter((o) => o.date === today && COUNTED(o)).length,
    lowStock: s.products.filter((p) => p.active && stock[p.id].state !== "ok").length,
    pendingApprovals: s.approvals.filter((a) => a.status === "pending").length,
    followUpsToday: s.partners.filter((p) => p.nextFollowUp && p.nextFollowUp <= today && p.stage !== "Lost").length,
  };
}
