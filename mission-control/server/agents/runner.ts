/**
 * Runs agents on their schedule (mission.config.ts → agents) while the server is up,
 * and saves what they draft to the Approvals queue. Agents never act on their own.
 */
import { eq } from "drizzle-orm";
import { config, type AgentId } from "../../mission.config";
import { todayISO } from "../../shared/dates";
import { db, newId, nowISO, schema } from "../db/client";
import { loadSnapshot } from "../lib/snapshot";
import { AGENTS, agentById } from "./index";

type Schedule = { every: "hourly" | "daily" | "weekly"; at?: string; weekday?: number };

export function nextRunAfter(s: Schedule, from = new Date()): Date {
  const d = new Date(from);
  if (s.every === "hourly") {
    d.setMinutes(0, 0, 0);
    d.setHours(d.getHours() + 1);
    return d;
  }
  const [h, m] = (s.at ?? "08:00").split(":").map(Number);
  d.setHours(h, m, 0, 0);
  if (s.every === "daily") {
    if (d <= from) d.setDate(d.getDate() + 1);
    return d;
  }
  const want = s.weekday ?? 1;
  while (d.getDay() !== want % 7 || d <= from) d.setDate(d.getDate() + 1);
  return d;
}

/** Called after an agent saved new drafts (the Telegram bot listens here). */
const listeners: (() => void)[] = [];
export const onDrafted = (fn: () => void) => listeners.push(fn);

export function runAgent(id: AgentId) {
  const agent = agentById(id);
  if (!agent) throw new Error(`Unknown agent ${id}`);
  const sched = config.agents[id] as Schedule;
  db.insert(schema.agentRuns).values({ agent: id, running: true }).onConflictDoUpdate({ target: schema.agentRuns.agent, set: { running: true } }).run();
  try {
    const snap = loadSnapshot();
    const mine = snap.approvals.filter((a) => a.agent === id);
    const revisions: Record<string, { note: string; version: number; body: string }> = {};
    for (const a of mine) if (a.status === "revision" && a.dedupeKey) revisions[a.dedupeKey] = { note: a.note, version: a.version, body: a.body };
    const drafts = agent.run({ snap, today: todayISO(), revisions });
    let added = 0;
    for (const d of drafts) {
      const existing = mine.filter((a) => a.dedupeKey === d.dedupeKey);
      if (existing.some((a) => a.status === "pending" || a.status === "approved" || a.status === "declined")) continue;
      const rev = revisions[d.dedupeKey];
      if (rev) db.update(schema.approvals).set({ status: "superseded" }).where(eq(schema.approvals.dedupeKey, d.dedupeKey)).run();
      db.insert(schema.approvals)
        .values({ id: newId("ap"), agent: id, kind: d.kind, title: d.title, body: d.body, payload: JSON.stringify(d.payload), dedupeKey: d.dedupeKey, version: (rev?.version ?? 0) + 1, createdAt: nowISO(), isDemo: !!d.isDemo })
        .run();
      added++;
    }
    const msg = added ? `Drafted ${added} item${added > 1 ? "s" : ""} for approval` : "Nothing new";
    db.update(schema.agentRuns).set({ running: false, lastRun: nowISO(), nextRun: nextRunAfter(sched).toISOString(), lastMessage: msg }).where(eq(schema.agentRuns.agent, id)).run();
    if (added) listeners.forEach((fn) => fn());
    return { added, message: msg };
  } catch (err) {
    db.update(schema.agentRuns).set({ running: false, lastMessage: `Error: ${(err as Error).message}` }).where(eq(schema.agentRuns.agent, id)).run();
    throw err;
  }
}

/** Checks every minute whether an agent is due. Agents that never ran run once at start-up. */
export function startScheduler() {
  const tick = () => {
    const runs = db.select().from(schema.agentRuns).all();
    for (const a of AGENTS) {
      const r = runs.find((x) => x.agent === a.id);
      const due = !r || !r.lastRun || (r.nextRun && new Date(r.nextRun) <= new Date());
      if (!due) continue;
      try {
        const res = runAgent(a.id);
        console.log(`[agent] ${a.name}: ${res.message}`);
      } catch (e) {
        console.error(`[agent] ${a.name} failed:`, e);
      }
    }
  };
  db.update(schema.agentRuns).set({ running: false }).run();
  tick();
  return setInterval(tick, 60_000);
}
