/**
 * Skroutz merchant orders → Revenue Bay.
 * To connect: put SKROUTZ_API_TOKEN in .env.local, then fill in fetchOrders() using the
 * Skroutz Merchants API documentation (developer.skroutz.gr). Convert each order to the CSV-like
 * rows below and the existing importer does the rest (matching SKUs, de-duplicating by order number).
 */
import { importOrders } from "../lib/importers";
import type { Adapter } from "./types";

async function fetchOrders(): Promise<Record<string, string | number>[]> {
  // TODO: call the Skroutz API with process.env.SKROUTZ_API_TOKEN and return rows like:
  // { order_number: "SKR-123", date: "2026-11-30", channel: "skroutz", customer: "Maria K.", sku: "IM-W610-BLK", qty: 1, unit_price: 149.89, status: "paid" }
  return [];
}

export const skroutz: Adapter = {
  id: "skroutz",
  name: "Skroutz orders",
  env: ["SKROUTZ_API_TOKEN"],
  configured: () => !!process.env.SKROUTZ_API_TOKEN,
  async sync() {
    if (!this.configured()) return "Not connected: add SKROUTZ_API_TOKEN to .env.local";
    const rows = await fetchOrders();
    if (!rows.length) return "No new orders (or fetchOrders() is not written yet)";
    const header = Object.keys(rows[0]);
    const csv = [header.join(","), ...rows.map((r) => header.map((h) => JSON.stringify(String(r[h] ?? ""))).join(","))].join("\n");
    const res = importOrders(csv, "skroutz");
    return `${res.added} new, ${res.updated} updated`;
  },
};
