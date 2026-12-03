import { addDays } from "../../shared/dates";
import { productPerformance } from "../lib/metrics";
import type { Agent, Draft } from "./types";
import { inFocus } from "./focus";

const HOOKS = [
  (n: string) => ({ title: `POV: taking a call on your ${n}`, caption: `No earbuds, no phone in hand. Just your ${n}. 🎧🕶️ #smartglasses #innometrics`, platform: "TikTok" }),
  (n: string) => ({ title: `3 things you didn't know ${n} can do`, caption: `Swipe for number 3 👉 ${n}, available on Skroutz. #wearables #techgreece`, platform: "Instagram" }),
  (n: string) => ({ title: `${n}: indoor vs outdoor test`, caption: `Same glasses, two lights. Which one is your vibe? #${n.replace(/\W/g, "")} #smartglasses`, platform: "TikTok" }),
  (n: string) => ({ title: `Gift idea: ${n} in a logo box`, caption: `Corporate gifts that people actually use. DM me for custom boxes. 🎁`, platform: "Instagram" }),
  (n: string) => ({ title: `A day in Athens with ${n}`, caption: `Coffee, calls, music, sun. All in one pair. ☀️ #athens #smartglasses`, platform: "Instagram" }),
  (n: string) => ({ title: `Unboxing ${n} in 15 seconds`, caption: `What's in the box? 📦 Link in bio. #unboxing #innometrics`, platform: "TikTok" }),
];

/** Three smartglasses post ideas per week, based on what's selling. */
export const storyteller: Agent = {
  id: "storyteller",
  name: "Storyteller",
  role: "Suggests 3 post ideas a week",
  room: "content",
  color: "#B98BFF",
  run({ snap, today, revisions }) {
    const glasses = new Set(snap.products.filter((p) => p.category === "glasses" && inFocus(p)).map((p) => p.id));
    const best = productPerformance(snap, addDays(today, -30)).filter((r) => glasses.has(r.productId));
    if (!best.length) return [];
    const week = addDays(today, -((new Date(today).getDay() + 6) % 7));
    const seed = Number(week.replace(/-/g, "")) % HOOKS.length;
    const drafts: Draft[] = [];
    for (let i = 0; i < 3; i++) {
      const r = best[i % best.length];
      const key = `idea:${week}:${i}`;
      const rev = revisions[key];
      const idea = HOOKS[(seed + i * 2 + (rev?.version ?? 0)) % HOOKS.length](r.name.split(" · ")[0]);
      drafts.push({
        kind: "caption",
        title: `Post idea: ${idea.title}`,
        body: `${idea.platform} · ${r.name} sold ${r.units} units in the last 30 days.\n\nCaption:\n${idea.caption}${rev ? `\n\n— Revised after your note: "${rev.note}"` : ""}\n\nApprove = add it to the Content Studio as an idea. Nothing is posted.`,
        payload: { ...idea, productId: r.productId },
        dedupeKey: key,
        isDemo: snap.products.find((p) => p.id === r.productId)?.isDemo,
      });
    }
    return drafts;
  },
};
