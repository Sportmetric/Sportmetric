import { config } from "../../mission.config";
import { addDays } from "../../shared/dates";
import { productName, stockLevels, unitCosts } from "../lib/metrics";
import type { Agent, Draft } from "./types";
import { inFocus } from "./focus";

export const quartermaster: Agent = {
  id: "quartermaster",
  name: "Quartermaster",
  role: "Watches stock, suggests reorders",
  room: "warehouse",
  color: "#3EF5C8",
  run({ snap, today }) {
    const stock = stockLevels(snap, today);
    const costs = unitCosts(snap);
    const open = new Set(snap.factoryOrders.filter((f) => f.status !== "arrived").flatMap((f) => f.items.map((i) => i.productId)));
    const drafts: Draft[] = [];
    for (const p of snap.products) {
      const s = stock[p.id];
      if (!p.active || !inFocus(p) || s.qty > s.threshold || open.has(p.id)) continue;
      const qty = Math.max(config.inventory.minReorderQty, Math.ceil(s.dailyRate * config.inventory.reorderCoverDays - Math.max(s.qty, 0)));
      const daysLeft = s.dailyRate > 0 ? Math.max(0, Math.floor(s.qty / s.dailyRate)) : null;
      const cost = costs[p.id];
      drafts.push({
        kind: "reorder",
        title: `Reorder ${qty} × ${productName(p)}`,
        body: [
          `${p.sku}: ${s.qty} in stock, threshold ${s.threshold}.`,
          `Selling about ${s.dailyRate.toFixed(1)} a day${daysLeft != null ? `, so roughly ${daysLeft} days left` : ""}.`,
          `${qty} units covers ${config.inventory.reorderCoverDays} days${cost != null ? `, about €${Math.round(qty * cost)} at €${cost.toFixed(2)} each` : ""}.`,
          `Approve = add a draft factory order in the Warehouse. Nothing is ordered from the factory.`,
        ].join("\n"),
        payload: { productId: p.id, qty, unitCost: cost },
        dedupeKey: `reorder:${p.id}:${addDays(today, -new Date(today).getDay())}`,
        isDemo: p.isDemo,
      });
    }
    return drafts;
  },
};
