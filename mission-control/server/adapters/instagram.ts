/**
 * Instagram post stats → Content Studio performance log.
 * To connect: add INSTAGRAM_ACCESS_TOKEN to .env.local and implement fetchStats() with the Instagram API.
 * Return one row per post; sync() saves them as post_metrics for the matching post (by title or post URL).
 */
import { and, eq } from "drizzle-orm";
import { todayISO } from "../../shared/dates";
import { db, newId, schema } from "../db/client";
import type { Adapter } from "./types";

interface Stat { title: string; views: number; likes: number; comments: number; saves: number; shares: number }

async function fetchStats(): Promise<Stat[]> {
  // TODO: call the Instagram API with process.env.INSTAGRAM_ACCESS_TOKEN
  return [];
}

export const instagram: Adapter = {
  id: "instagram",
  name: "Instagram stats",
  env: ["INSTAGRAM_ACCESS_TOKEN"],
  configured: () => !!process.env.INSTAGRAM_ACCESS_TOKEN,
  async sync() {
    if (!this.configured()) return "Not connected: add INSTAGRAM_ACCESS_TOKEN to .env.local";
    const stats = await fetchStats();
    let n = 0;
    for (const s of stats) {
      const post = db.select().from(schema.posts).where(and(eq(schema.posts.platform, "Instagram"), eq(schema.posts.title, s.title))).get();
      if (!post) continue;
      const { title: _t, ...m } = s;
      db.insert(schema.postMetrics).values({ id: newId("pm"), postId: post.id, date: todayISO(), ...m }).run();
      n++;
    }
    return `${n} posts updated`;
  },
};
