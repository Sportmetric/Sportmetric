/** Approve / Request revision. Used by the web app and by the Telegram bot, so both behave the same. */
import { eq } from "drizzle-orm";
import type { AgentId } from "../../mission.config";
import { db, nowISO, schema } from "../db/client";
import { applyApproval } from "./actions";
import { runAgent } from "./runner";

export function approve(id: string, edits: { note?: string; body?: string; payload?: Record<string, unknown> } = {}) {
  const a = db.select().from(schema.approvals).where(eq(schema.approvals.id, id)).get();
  if (!a) throw new Error("Not found");
  if (a.status !== "pending" && a.status !== "revision") throw new Error(`Already ${a.status}`);
  const message = applyApproval(a, edits);
  const payload = { ...JSON.parse(a.payload), ...(edits.payload ?? {}) };
  db.update(schema.approvals)
    .set({ status: "approved", note: edits.note ?? a.note, body: edits.body ?? a.body, payload: JSON.stringify(payload), decidedAt: nowISO() })
    .where(eq(schema.approvals.id, a.id))
    .run();
  return { approval: a, message };
}

/** Decline: nothing happens, and the agent won't suggest the same thing again. */
export function decline(id: string, note = "") {
  const a = db.select().from(schema.approvals).where(eq(schema.approvals.id, id)).get();
  if (!a) throw new Error("Not found");
  if (a.status !== "pending" && a.status !== "revision") throw new Error(`Already ${a.status}`);
  db.update(schema.approvals).set({ status: "declined", note, decidedAt: nowISO() }).where(eq(schema.approvals.id, a.id)).run();
  return { approval: a, message: "Declined. Nothing was changed." };
}

export function requestRevision(id: string, note = "") {
  const a = db.select().from(schema.approvals).where(eq(schema.approvals.id, id)).get();
  if (!a) throw new Error("Not found");
  if (a.status !== "pending") throw new Error(`Already ${a.status}`);
  db.update(schema.approvals).set({ status: "revision", note, decidedAt: nowISO() }).where(eq(schema.approvals.id, a.id)).run();
  // Let the agent redo it right away.
  const res = runAgent(a.agent as AgentId);
  return { approval: a, message: res.added ? "The agent made a new version" : "Sent back. The agent will redo it on its next run." };
}
