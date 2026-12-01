import { categoryLabel, config, isStockPurchase } from "../../mission.config";
import { addDays, fmtDate } from "../../shared/dates";
import type { Agent, Draft } from "./types";

const eur = (v: number) => new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR" }).format(v);

/** Suggest a category from the keywords in mission.config.ts. */
export function suggestCategory(supplier: string, description: string): string {
  const text = `${supplier} ${description}`.toLowerCase();
  for (const c of config.expenseCategories) if (c.keywords.some((k) => text.includes(k))) return c.id;
  return "other";
}

export const treasurer: Agent = {
  id: "treasurer",
  name: "Treasurer",
  role: "Categorises expenses, flags anything unusual",
  room: "treasury",
  color: "#FFB347",
  run({ snap }) {
    const drafts: Draft[] = [];
    for (const e of snap.expenses.filter((x) => !x.category)) {
      const cat = suggestCategory(e.supplier, e.description);
      drafts.push({
        kind: "expense_category",
        title: `Categorise: ${e.supplier || e.description} · ${eur(e.amount)}`,
        body: `${fmtDate(e.date)} · ${e.description}\nSuggested category: ${categoryLabel(cat)}${cat === "other" ? " (no keyword matched; pick one before approving)" : ""}`,
        payload: { expenseId: e.id, category: cat },
        dedupeKey: `cat:${e.id}`,
        isDemo: e.isDemo,
      });
    }
    for (const e of snap.expenses.filter((x) => !x.reviewed && x.category)) {
      if (isStockPurchase(e.category)) continue;
      const reasons: string[] = [];
      const same = snap.expenses.filter((o) => o.id !== e.id && o.category === e.category && o.date >= addDays(e.date, -180) && o.date <= e.date);
      if (same.length >= 2) {
        const sorted = same.map((o) => o.amount).sort((a, b) => a - b);
        const median = sorted[Math.floor(sorted.length / 2)];
        if (e.amount > median * config.treasury.unusualMultiplier)
          reasons.push(`${eur(e.amount)} is ${(e.amount / median).toFixed(1)}× the usual ${categoryLabel(e.category)} amount (${eur(median)}).`);
      }
      const dup = snap.expenses.find(
        (o) => o.id !== e.id && o.supplier && o.supplier === e.supplier && Math.abs(o.amount - e.amount) < 0.01 && Math.abs(new Date(o.date).getTime() - new Date(e.date).getTime()) <= config.treasury.duplicateWindowDays * 86_400_000,
      );
      if (dup) reasons.push(`Possible duplicate of the ${fmtDate(dup.date)} expense with the same supplier and amount.`);
      if (!reasons.length) continue;
      drafts.push({
        kind: "expense_flag",
        title: `Check: ${e.supplier} · ${eur(e.amount)}`,
        body: `${fmtDate(e.date)} · ${e.description}\n${reasons.join("\n")}\nApprove = "I checked it, it's fine".`,
        payload: { expenseId: e.id },
        dedupeKey: `flag:${e.id}`,
        isDemo: e.isDemo,
      });
    }
    return drafts;
  },
};
