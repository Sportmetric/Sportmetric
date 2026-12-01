import { channelLabel } from "../../mission.config";
import { addDays, fmtDateShort } from "../../shared/dates";
import { COUNTED, orderEconomics, productPerformance, topBar, unitCosts } from "../lib/metrics";
import type { Agent } from "./types";

const eur = (v: number) => new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(v);
const pct = (a: number, b: number) => (b ? `${a >= b ? "+" : "−"}${Math.abs(((a - b) / b) * 100).toFixed(0)}%` : "n/a");

/** A short summary of the last 7 days vs the 7 days before. */
export const analyst: Agent = {
  id: "analyst",
  name: "Analyst",
  role: "Writes the weekly summary",
  room: "analytics",
  color: "#7AA8FF",
  run({ snap, today }) {
    const costs = unitCosts(snap);
    const week = (from: string, to: string) => {
      const os = snap.orders.filter((o) => COUNTED(o) && o.date >= from && o.date <= to);
      const ec = os.map((o) => ({ o, e: orderEconomics(o, costs) }));
      const byCh: Record<string, number> = {};
      ec.forEach(({ o, e }) => (byCh[o.channel] = (byCh[o.channel] || 0) + e.gross));
      return { orders: os.length, revenue: ec.reduce((s, x) => s + x.e.gross, 0), profit: ec.reduce((s, x) => s + x.e.profit, 0), byCh };
    };
    const end = addDays(today, -1);
    const cur = week(addDays(today, -7), end);
    const prev = week(addDays(today, -14), addDays(today, -8));
    if (!cur.orders && !prev.orders) return [];
    const best = productPerformance(snap, addDays(today, -7))[0];
    const topCh = Object.entries(cur.byCh).sort((a, b) => b[1] - a[1])[0];
    const tb = topBar(snap, today);
    const aov = cur.orders ? cur.revenue / cur.orders : 0;
    const body = [
      `Week ${fmtDateShort(addDays(today, -7))} – ${fmtDateShort(end)}`,
      "",
      `• Revenue ${eur(cur.revenue)} (${pct(cur.revenue, prev.revenue)} vs previous week) from ${cur.orders} orders.`,
      `• Gross profit on orders ${eur(cur.profit)}; average order ${eur(aov)}.`,
      topCh ? `• Biggest channel: ${channelLabel(topCh[0])} with ${eur(topCh[1])}.` : "",
      best ? `• Best seller: ${best.name}, ${best.units} units.` : "",
      `• Month so far: ${eur(tb.revenue)} revenue, ${eur(tb.spend)} spend, ${eur(tb.netProfit)} net profit.`,
      tb.lowStock ? `• ${tb.lowStock} SKU${tb.lowStock > 1 ? "s are" : " is"} low on stock.` : "• Stock levels are fine.",
      tb.followUpsToday ? `• ${tb.followUpsToday} partner follow-up${tb.followUpsToday > 1 ? "s are" : " is"} due.` : "",
    ].filter(Boolean);
    return [
      {
        kind: "summary",
        title: `Weekly summary · ${fmtDateShort(end)}`,
        body: body.join("\n"),
        payload: {},
        dedupeKey: `summary:${today}`,
        isDemo: snap.orders.some((o) => o.isDemo),
      },
    ];
  },
};
