import type { AgentId } from "../../mission.config";
import type { Snapshot } from "../lib/snapshot";

/** Something an agent wants you to look at. Saved to the Approvals queue as "pending". */
export interface Draft {
  kind: "email" | "outreach" | "reorder" | "caption" | "expense_category" | "expense_flag" | "summary";
  title: string;
  body: string;
  /** What happens when you press Approve (see actions.ts). */
  payload: Record<string, unknown>;
  /** Same key = same suggestion; an agent never re-suggests something already pending or approved. */
  dedupeKey: string;
  isDemo?: boolean;
}

export interface AgentContext {
  snap: Snapshot;
  today: string;
  /** Drafts you sent back with "Request revision", keyed by dedupeKey. */
  revisions: Record<string, { note: string; version: number; body: string }>;
}

export interface Agent {
  id: AgentId;
  name: string;
  role: string;
  /** Room on the station map where this agent works. */
  room: string;
  /** Sprite colour. */
  color: string;
  run(ctx: AgentContext): Draft[];
}
