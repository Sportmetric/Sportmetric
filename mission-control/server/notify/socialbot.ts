/**
 * Hand-off to the InnoMetrics social posting bot (the repository's `social/` bot, run by
 * GitHub Actions + an hourly Claude run). Mission Control adds a post to that bot's queue;
 * the bot then writes the final caption, asks you to Approve in its Telegram chat, and posts
 * to Instagram / TikTok from the cloud (even when this computer is off).
 *
 * How the queue works (social/innosocial/store.py): it is a JSON file pinned in the bot's chat.
 * To add a post we: upload the video to that chat, read the pinned queue, add a post with
 * status "new", and pin a new copy (merging if the bot saved in the meantime), exactly like the bot does.
 * We never call getUpdates, so we don't compete with the bot for its messages.
 */
import { eq } from "drizzle-orm";
import { db, schema } from "../db/client";
import { toISO } from "../../shared/dates";

const API = process.env.TELEGRAM_API_BASE || "https://api.telegram.org";
const STATE_NAME = "innometrics-social-queue.json";

const kvGet = (key: string) => db.select().from(schema.kv).where(eq(schema.kv.key, key)).get()?.value ?? null;
const kvSet = (key: string, value: string) => db.insert(schema.kv).values({ key, value }).onConflictDoUpdate({ target: schema.kv.key, set: { value } }).run();
const kvDel = (key: string) => db.delete(schema.kv).where(eq(schema.kv.key, key)).run();

const token = () => kvGet("social.token") || process.env.SOCIAL_BOT_TOKEN || "";
const chatId = () => kvGet("social.chatId") || process.env.SOCIAL_CHAT_ID || "";

async function call<T = any>(method: string, body: Record<string, unknown> | FormData = {}, tok = token()): Promise<T> {
  const form = body instanceof FormData;
  const res = await fetch(`${API}/bot${tok}/${method}`, {
    method: "POST",
    headers: form ? undefined : { "Content-Type": "application/json" },
    body: form ? body : JSON.stringify(body),
  });
  const json = (await res.json().catch(() => ({}))) as { ok: boolean; result: T; description?: string };
  if (!json.ok) throw new Error(json.description || `Telegram ${method} failed (${res.status})`);
  return json.result;
}

// ---------------- queue file (same format and rules as social/innosocial/store.py) ----------------
type Queue = { version: number; seq: number; tg_offset: number; state_message_id: number | null; tiktok: any; posts: Record<string, any> };
const emptyQueue = (): Queue => ({ version: 1, seq: 0, tg_offset: 0, state_message_id: null, tiktok: {}, posts: {} });

async function loadQueue(): Promise<Queue> {
  const chat = await call<any>("getChat", { chat_id: chatId() });
  const pinned = chat.pinned_message ?? {};
  const doc = pinned.document ?? {};
  if (doc.file_name !== STATE_NAME) return emptyQueue();
  const file = await call<{ file_path: string }>("getFile", { file_id: doc.file_id });
  const res = await fetch(`${API}/file/bot${token()}/${file.file_path}`);
  if (!res.ok) throw new Error("Could not download the posting bot's queue");
  const q = (await res.json()) as Queue;
  q.state_message_id = pinned.message_id;
  return q;
}

const lastChange = (p: any): [number, number] => {
  const h = p?.history ?? [];
  return [h.length ? h[h.length - 1].at : 0, h.length];
};
const ge = (a: [number, number], b: [number, number]) => a[0] > b[0] || (a[0] === b[0] && a[1] >= b[1]);

/** Same merge rule as the bot: each post keeps whichever side changed it last; counters take the larger value. */
function merge(ours: Queue, theirs: Queue): Queue {
  const out = { ...ours };
  out.seq = Math.max(ours.seq ?? 0, theirs.seq ?? 0);
  out.tg_offset = Math.max(ours.tg_offset ?? 0, theirs.tg_offset ?? 0);
  if ((theirs.tiktok?.expires_at ?? 0) > (ours.tiktok?.expires_at ?? 0)) out.tiktok = theirs.tiktok;
  const posts = { ...(theirs.posts ?? {}) };
  for (const [id, p] of Object.entries(ours.posts ?? {})) if (!(id in posts) || ge(lastChange(p), lastChange(posts[id]))) posts[id] = p;
  out.posts = posts;
  return out;
}

/** `beforeMerge` lets the caller react when the bot saved in the meantime (e.g. to avoid reusing a post id). */
async function saveQueue(q: Queue, beforeMerge?: (latest: Queue) => void) {
  let old = q.state_message_id;
  const current = (await call<any>("getChat", { chat_id: chatId() })).pinned_message?.message_id;
  if (current && old && current !== old) {
    const latest = await loadQueue();
    beforeMerge?.(latest);
    Object.assign(q, merge(q, latest));
    old = latest.state_message_id;
  }
  const form = new FormData();
  form.set("chat_id", chatId());
  form.set("caption", "⚙️ Queue data for the posting bot - please keep pinned.");
  form.set("disable_notification", "true");
  form.set("document", new Blob([JSON.stringify(q, null, 1)], { type: "application/json" }), STATE_NAME);
  const msg = await call<{ message_id: number }>("sendDocument", form);
  await call("pinChatMessage", { chat_id: chatId(), message_id: msg.message_id, disable_notification: true });
  q.state_message_id = msg.message_id;
  if (old && old !== msg.message_id) {
    await call("unpinChatMessage", { chat_id: chatId(), message_id: old }).catch(() => {});
    await call("deleteMessage", { chat_id: chatId(), message_id: old }).catch(() => {});
  }
}

// ---------------- setup ----------------
export async function connect(newToken: string, newChat: string) {
  const t = newToken.trim();
  const c = newChat.trim();
  if (!/^\d+:[\w-]{20,}$/.test(t)) throw new Error("That doesn't look like a bot token (123456789:ABC-DEF…)");
  if (!/^-?\d+$/.test(c)) throw new Error("The chat id is a number, like 123456789");
  const me = await call<{ username: string }>("getMe", {}, t);
  const chat = await call<any>("getChat", { chat_id: c }, t);
  const hasQueue = chat.pinned_message?.document?.file_name === STATE_NAME;
  kvSet("social.token", t);
  kvSet("social.chatId", c);
  kvSet("social.username", me.username);
  return { ...status(), hasQueue };
}

export function status() {
  return { connected: !!(token() && chatId()), username: kvGet("social.username") };
}

export function disconnect() {
  ["social.token", "social.chatId", "social.username"].forEach(kvDel);
}

// ---------------- hand-off ----------------
export const MAX_VIDEO = 20 * 1024 * 1024; // the bot can only download 20 MB from Telegram

export async function sendPost(opts: { postId: string; video: File; targets: ("instagram" | "tiktok")[]; caption: string; title: string; when: string }) {
  if (!status().connected) throw new Error("Connect the posting bot first (Data dock)");
  if (!opts.targets.length) throw new Error("Pick Instagram and/or TikTok");
  if (opts.video.size > MAX_VIDEO) throw new Error("The video is over 20 MB. Export it smaller (e.g. 1080p, shorter) and try again.");
  if (!/^video\//.test(opts.video.type)) throw new Error("That file isn't a video");
  const post = db.select().from(schema.posts).where(eq(schema.posts.id, opts.postId)).get();
  if (!post) throw new Error("Post not found");
  if (post.socialId) throw new Error(`Already sent to the posting bot as ${post.socialId}`);

  // 1. Put the video in the bot's chat (that's where the bot downloads it from).
  const form = new FormData();
  form.set("chat_id", chatId());
  form.set("caption", `🛰 From Mission Control: ${opts.title}`.slice(0, 1000));
  form.set("disable_notification", "true");
  form.set("supports_streaming", "true");
  form.set("video", opts.video, opts.video.name || "video.mp4");
  const msg = await call<any>("sendVideo", form);
  const v = msg.video ?? msg.document;
  if (!v?.file_id) throw new Error("Telegram didn't accept the video");

  // 2. Add it to the queue as a new post; the hourly run drafts the caption and time and asks you to approve.
  const q = await loadQueue();
  q.seq = (q.seq ?? 0) + 1;
  let id = `P${q.seq}`;
  const now = Date.now() / 1000;
  const note = [
    `From Mission Control: ${opts.title}`,
    opts.caption ? `Caption idea: ${opts.caption}` : "",
    opts.when ? `Preferred time: ${opts.when}` : "",
  ]
    .filter(Boolean)
    .join("\n");
  q.posts[id] = {
    id,
    status: "new",
    created_at: now,
    note,
    targets: opts.targets,
    source: { file_id: v.file_id, file_unique_id: v.file_unique_id, file_size: v.file_size, duration: v.duration, width: v.width, height: v.height },
    video_message_id: msg.message_id,
    caption: "",
    scheduled_at: null,
    instructions: [],
    platforms: {},
    preview_message_id: null,
    prompt_message_ids: [],
    history: [{ at: now, event: "received from Mission Control" }, { at: now, event: "targets: " + opts.targets.join(",") }],
  };
  await saveQueue(q, (latest) => {
    // The bot added its own post with the same number while we were saving: take the next free one.
    if (latest.posts[id] && latest.posts[id].video_message_id !== msg.message_id) {
      const next = Math.max(latest.seq ?? 0, q.seq) + 1;
      const moved = { ...q.posts[id], id: `P${next}` };
      delete q.posts[id];
      id = moved.id;
      q.posts[id] = moved;
      q.seq = next;
    }
  });
  await call("sendMessage", {
    chat_id: chatId(),
    reply_to_message_id: msg.message_id,
    disable_notification: true,
    parse_mode: "HTML",
    text: `🎬 Got it - <b>${id}</b> → ${opts.targets.map((t) => (t === "instagram" ? "Instagram" : "TikTok")).join(", ")}. The draft is coming within the hour.`,
  }).catch(() => {});

  db.update(schema.posts).set({ socialId: id, socialStatus: "new", socialInfo: JSON.stringify({ targets: opts.targets }) }).where(eq(schema.posts.id, opts.postId)).run();
  return { id };
}

/** Reads the queue and copies each handed-off post's status (and links once published) into Mission Control. */
export async function syncStatuses() {
  if (!status().connected) return { updated: 0 };
  const mine = db.select().from(schema.posts).all().filter((p) => p.socialId);
  const q = await loadQueue();
  saveRadar(q);
  let updated = 0;
  for (const p of mine) {
    const s = q.posts[p.socialId!];
    if (!s) continue;
    const info = {
      targets: s.targets,
      scheduledAt: s.scheduled_at ? new Date(s.scheduled_at * 1000).toISOString() : null,
      scheduledDay: s.scheduled_at ? toISO(new Date(s.scheduled_at * 1000)) : null,
      caption: s.caption || null,
      platforms: Object.fromEntries(Object.entries(s.platforms ?? {}).map(([k, v]: [string, any]) => [k, { status: v.status, url: v.url || null, error: v.error || null, note: v.note || null }])),
    };
    const patch: Partial<typeof schema.posts.$inferInsert> = { socialStatus: s.status, socialInfo: JSON.stringify(info) };
    if (s.caption && !p.caption) patch.caption = s.caption;
    if (info.scheduledAt && (s.status === "approved" || s.status === "awaiting_approval")) {
      patch.date = info.scheduledDay!;
      if (p.status !== "posted") patch.status = "scheduled";
    }
    if (s.status === "published") {
      patch.status = "posted";
      if (info.scheduledDay) patch.date = info.scheduledDay;
    }
    if (p.socialStatus !== s.status || p.socialInfo !== patch.socialInfo) {
      db.update(schema.posts).set(patch).where(eq(schema.posts.id, p.id)).run();
      updated++;
    }
  }
  return { updated };
}

/** Radar data that travels in the posting bot's queue: this week's ideas and the story ads it queued. */
function saveRadar(q: Queue) {
  const r = (q as any).radar ?? {};
  const stories = Object.values(q.posts ?? {})
    .filter((p: any) => p.kind === "story")
    .map((p: any) => ({
      id: p.id,
      title: p.note ?? "",
      status: p.status,
      scheduledAt: p.scheduled_at ? new Date(p.scheduled_at * 1000).toISOString() : null,
      result: p.platforms?.instagram?.note || p.platforms?.instagram?.status || null,
      error: p.platforms?.instagram?.error || null,
      mode: p.story_mode ?? "auto",
    }))
    .sort((a, b) => (b.scheduledAt ?? "").localeCompare(a.scheduledAt ?? ""));
  kvSet("radar.data", JSON.stringify({ ideas: Array.isArray(r.ideas) ? r.ideas : [], ideasUpdatedAt: r.updated_at ? new Date(r.updated_at * 1000).toISOString() : null, stories, checkedAt: new Date().toISOString() }));
}

export function radarData() {
  const raw = kvGet("radar.data");
  return raw ? JSON.parse(raw) : { ideas: [], ideasUpdatedAt: null, stories: [], checkedAt: null };
}

export function startSocialSync() {
  const run = () => syncStatuses().catch((e) => console.error("[posting bot]", (e as Error).message));
  setTimeout(run, 10_000);
  setInterval(run, 10 * 60_000);
}
