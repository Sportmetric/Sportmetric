/**
 * Gmail → turns an APPROVED Diplomat email into a Gmail draft (never sends it).
 * To connect: add GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and GOOGLE_REFRESH_TOKEN to .env.local,
 * then implement createDraft() with the Gmail API (users.drafts.create), and call it from
 * server/agents/actions.ts in the "email" case.
 */
import type { Adapter } from "./types";

export async function createDraft(_to: string, _subject: string, _body: string): Promise<void> {
  throw new Error("Gmail adapter not implemented yet");
}

export const gmail: Adapter = {
  id: "gmail",
  name: "Gmail drafts",
  env: ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "GOOGLE_REFRESH_TOKEN"],
  configured: () => !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_REFRESH_TOKEN),
};
