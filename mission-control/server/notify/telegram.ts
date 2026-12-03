/**
 * Telegram bot: sends every new draft from the crew to your phone with Approve / Revise buttons,
 * and a short morning summary. It only talks to the one chat you paired from the Data dock.
 *
 * It uses long polling (getUpdates), so it works from your laptop with no public address.
 * Use a NEW bot from @BotFather for this: a bot can only be polled by one program at a time.
 */
import { and, asc, eq, gte, isNull } from "drizzle-orm";
import { config, type AgentId } from "../../mission.config";
import { db, nowISO, schema } from "../db/client";
import { approve, decline, requestRevision } from "../agents/decide";
import { AGENTS } from "../agents";
import { onDrafted, runAgent } from "../agents/runner";
import { loadSnapshot } from "../lib/snapshot";
import { topBar } from "../lib/metrics";
import { todayISO } from "../../shared/dates";
import type { ApprovalRow } from "../lib/snapshot";

const API = process.env.TELEGRAM_API_BASE || "https://api.telegram.org";

// ---------------- settings (stored in the local database) ----------------
const kvGet = (key: string) => db.select().from(schema.kv).where(eq(schema.kv.key, key)).get()?.value ?? null;
const kvSet = (key: string, value: string) => db.insert(schema.kv).values({ key, value }).onConflictDoUpdate({ target: schema.kv.key, set: { value } }).run();
const kvDel = (key: string) => db.delete(schema.kv).where(eq(schema.kv.key, key)).run();

const token = () => kvGet("telegram.token") || process.env.MISSION_TELEGRAM_BOT_TOKEN || "";
const chatId = () => kvGet("telegram.chatId") || process.env.MISSION_TELEGRAM_CHAT_ID || "";

async function call<T = any>(method: string, body: Record<string, unknown> = {}, tok = token()): Promise<T> {
  const res = await fetch(`${API}/bot${tok}/${method}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const json = (await res.json().catch(() => ({}))) as { ok: boolean; result: T; description?: string };
  if (!json.ok) throw new Error(json.description || `Telegram ${method} failed (${res.status})`);
  return json.result;
}

// ---------------- connect / status (used by the Data dock) ----------------
export async function connect(newToken: string) {
  const t = newToken.trim();
  if (!/^\d+:[\w-]{20,}$/.test(t)) throw new Error("That doesn't look like a bot token. It looks like 123456789:ABC-DEF…");
  const me = await call<{ username: string }>("getMe", {}, t);
  kvSet("telegram.token", t);
  kvSet("telegram.username", me.username);
  kvSet("telegram.pairCode", String(Math.floor(100000 + Math.random() * 900000)));
  kvDel("telegram.chatId");
  kvDel("telegram.offset");
  return status();
}

export function status() {
  const username = kvGet("telegram.username");
  const code = kvGet("telegram.pairCode");
  return {
    connected: !!token(),
    username,
    paired: !!chatId(),
    pairLink: username && code && !chatId() ? `https://t.me/${username}?start=${code}` : null,
    lastError,
  };
}

export function disconnect() {
  ["telegram.token", "telegram.username", "telegram.pairCode", "telegram.chatId", "telegram.offset", "telegram.pairedAt"].forEach(kvDel);
}

export async function sendTest() {
  if (!chatId()) throw new Error("Pair your phone first");
  await call("sendMessage", { chat_id: chatId(), text: "🛰 Mission Control is connected. Drafts from the crew will appear here." });
}

// ---------------- messages ----------------
const ICON: Record<string, string> = { prospector: "📨", treasurer: "💰", quartermaster: "📦", diplomat: "🤝", storyteller: "🎬", analyst: "📊" };
const KIND: Record<string, string> = { outreach: "Intro email", email: "Draft email", reorder: "Reorder", caption: "Post idea", expense_category: "Expense category", expense_flag: "Unusual expense", summary: "Weekly summary" };
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s);

function inQuietHours(d = new Date()) {
  const { from, to } = config.telegram.quietHours;
  const now = d.getHours() * 60 + d.getMinutes();
  const m = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  return m(from) <= m(to) ? now >= m(from) && now < m(to) : now >= m(from) || now < m(to);
}

function render(a: ApprovalRow) {
  const p = JSON.parse(a.payload || "{}");
  const agent = AGENTS.find((x) => x.id === a.agent);
  const head = `${ICON[a.agent] ?? "🤖"} <b>${esc(agent?.name ?? a.agent)}</b> · ${esc(KIND[a.kind] ?? a.kind)}${a.version > 1 ? ` · v${a.version}` : ""}${a.isDemo ? " · <i>demo</i>" : ""}`;
  const lines = [head, `<b>${esc(a.title)}</b>`, ""];
  if (a.kind === "email" || a.kind === "outreach") {
    lines.push(`To: ${esc(p.to || "(no email saved for this partner)")}`, `Subject: ${esc(p.subject ?? "")}`, "");
  }
  lines.push(esc(cut(a.body, 3000)));
  const keyboard =
    a.kind === "summary"
      ? [[{ text: "✅ Got it", callback_data: `ap:${a.id}` }]]
      : [
          [
            { text: "✅ Approve", callback_data: `ap:${a.id}` },
            { text: "↺ Revise", callback_data: `rv:${a.id}` },
            { text: "❌ Decline", callback_data: `dc:${a.id}` },
          ],
        ];
  return { text: lines.join("\n"), reply_markup: { inline_keyboard: keyboard } };
}

async function sendApproval(a: ApprovalRow) {
  const m = render(a);
  const sent = await call<{ message_id: number }>("sendMessage", { chat_id: chatId(), parse_mode: "HTML", disable_notification: inQuietHours(), ...m });
  db.update(schema.approvals).set({ telegramMessageId: sent.message_id }).where(eq(schema.approvals.id, a.id)).run();
}

/** Marks a Telegram message as decided (adds a line, removes the buttons). */
async function markDecided(a: ApprovalRow, line: string) {
  if (!a.telegramMessageId || !chatId()) return;
  const m = render(a);
  await call("editMessageText", { chat_id: chatId(), message_id: a.telegramMessageId, parse_mode: "HTML", text: `${m.text}\n\n${esc(line)}` }).catch(() => {});
}

let sending = false;
/** Sends drafts created after pairing that haven't been sent yet. */
export async function sendNew() {
  if (sending || !token() || !chatId()) return;
  sending = true;
  try {
    const since = kvGet("telegram.pairedAt") ?? nowISO();
    const rows = db
      .select()
      .from(schema.approvals)
      .where(and(eq(schema.approvals.status, "pending"), isNull(schema.approvals.telegramMessageId), gte(schema.approvals.createdAt, since)))
      .orderBy(asc(schema.approvals.createdAt))
      .all();
    for (const a of rows) await sendApproval(a);
  } finally {
    sending = false;
  }
}

/** Sends every pending draft (on request, e.g. /pending). */
async function sendAllPending() {
  const rows = db.select().from(schema.approvals).where(eq(schema.approvals.status, "pending")).orderBy(asc(schema.approvals.createdAt)).all();
  if (!rows.length) return call("sendMessage", { chat_id: chatId(), text: "Nothing is waiting for you ✓" });
  for (const a of rows) await sendApproval(a);
}

function summaryText() {
  const t = topBar(loadSnapshot());
  const eur = (v: number) => new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }).format(v);
  return [
    "☀️ <b>Good morning from Mission Control</b>",
    "",
    `Revenue this month: <b>${eur(t.revenue)}</b>`,
    `Spend: ${eur(t.spend)} · Net profit: <b>${eur(t.netProfit)}</b>`,
    `Orders today: ${t.ordersToday} · Low stock: ${t.lowStock}`,
    `Follow-ups due: ${t.followUpsToday}`,
    "",
    t.pendingApprovals ? `📋 <b>${t.pendingApprovals}</b> item${t.pendingApprovals > 1 ? "s" : ""} waiting for your OK` : "Nothing waiting for your OK ✓",
  ].join("\n");
}
const showAllButton = { inline_keyboard: [[{ text: "📋 Show what's waiting", callback_data: "all" }]] };

// ---------------- incoming ----------------
const awaitingNote = new Map<string, string>(); // chat id → approval id

async function onMessage(msg: any) {
  const chat = String(msg.chat?.id ?? "");
  const text: string = (msg.text ?? "").trim();
  if (!chatId()) {
    const code = kvGet("telegram.pairCode");
    if (text.startsWith("/start") && code && text.split(/\s+/)[1] === code) {
      kvSet("telegram.chatId", chat);
      kvSet("telegram.pairedAt", nowISO());
      kvDel("telegram.pairCode");
      await call("sendMessage", { chat_id: chat, parse_mode: "HTML", text: "✅ <b>Paired!</b> From now on the crew sends its drafts here.\n\n" + summaryText(), reply_markup: showAllButton });
    } else {
      await call("sendMessage", { chat_id: chat, text: "This is a private bot. Open the pairing link from Mission Control → Data dock." });
    }
    return;
  }
  if (chat !== chatId()) return; // ignore everyone else
  const pendingNote = awaitingNote.get(chat);
  if (pendingNote && !text.startsWith("/")) {
    awaitingNote.delete(chat);
    return revise(pendingNote, text);
  }
  const cmd = text.split(/\s+/)[0].toLowerCase();
  if (cmd === "/status") return call("sendMessage", { chat_id: chat, parse_mode: "HTML", text: summaryText(), reply_markup: showAllButton });
  if (cmd === "/pending") return sendAllPending();
  if (cmd === "/run") {
    let added = 0;
    for (const a of AGENTS) added += runAgent(a.id as AgentId).added;
    return call("sendMessage", { chat_id: chat, text: added ? `The crew drafted ${added} new item(s).` : "The crew ran: nothing new." });
  }
  return call("sendMessage", {
    chat_id: chat,
    text: "Commands:\n/status – today's numbers\n/pending – everything waiting for your OK\n/run – run the whole crew now\n\nTap ✅ Approve or ↺ Revise under any draft.",
  });
}

async function revise(id: string, note: string) {
  try {
    const { approval, message } = requestRevision(id, note);
    await markDecided(approval, `↺ Sent back${note ? `: "${note}"` : ""}`);
    await call("sendMessage", { chat_id: chatId(), text: `↺ ${message}` });
    await sendNew();
  } catch (e) {
    await call("sendMessage", { chat_id: chatId(), text: `⚠️ ${(e as Error).message}` });
  }
}

async function onCallback(cq: any) {
  const chat = String(cq.message?.chat?.id ?? "");
  const answer = (text: string) => call("answerCallbackQuery", { callback_query_id: cq.id, text }).catch(() => {});
  if (chat !== chatId()) return answer("Not allowed");
  const [action, id] = String(cq.data ?? "").split(":");
  try {
    if (action === "ap") {
      const { approval, message } = approve(id);
      await answer("Approved");
      await markDecided(approval, `✅ Approved. ${message}`);
    } else if (action === "dc") {
      const { approval } = decline(id);
      await answer("Declined");
      await markDecided(approval, "❌ Declined");
    } else if (action === "rv") {
      awaitingNote.set(chat, id);
      await answer("Write a note");
      await call("sendMessage", { chat_id: chat, text: "✍️ What should change? Reply with a short note, or tap Skip.", reply_markup: { inline_keyboard: [[{ text: "Skip, just redo it", callback_data: `rvs:${id}` }]] } });
    } else if (action === "rvs") {
      awaitingNote.delete(chat);
      await answer("Sent back");
      await revise(id, "");
    } else if (action === "all") {
      await answer("Sending…");
      await sendAllPending();
    }
  } catch (e) {
    await answer((e as Error).message);
    // Already decided in the app: remove the buttons so it doesn't look open.
    const a = db.select().from(schema.approvals).where(eq(schema.approvals.id, id)).get();
    if (a && a.status !== "pending") await markDecided(a, a.status === "approved" ? "✅ Already approved" : a.status === "declined" ? "❌ Already declined" : "↺ Already sent back");
  }
}

/** The web app calls this after you decide there, so the Telegram message updates too. */
export function syncDecision(id: string) {
  const a = db.select().from(schema.approvals).where(eq(schema.approvals.id, id)).get();
  if (a) void markDecided(a, a.status === "approved" ? "✅ Approved in the app" : a.status === "declined" ? "❌ Declined in the app" : "↺ Sent back in the app");
}

// ---------------- loop ----------------
let lastError: string | null = null;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function startTelegram() {
  onDrafted(() => void sendNew().catch((e) => console.error("[telegram]", e.message)));

  (async () => {
    for (;;) {
      if (!token()) {
        await sleep(5000);
        continue;
      }
      try {
        const offset = Number(kvGet("telegram.offset") ?? 0);
        const updates = await call<any[]>("getUpdates", { offset, timeout: 25, allowed_updates: ["message", "callback_query"] });
        lastError = null;
        for (const u of updates) {
          kvSet("telegram.offset", String(u.update_id + 1));
          try {
            if (u.message) await onMessage(u.message);
            if (u.callback_query) await onCallback(u.callback_query);
          } catch (e) {
            console.error("[telegram] update failed:", (e as Error).message);
          }
        }
        await sendNew();
      } catch (e) {
        const msg = (e as Error).message;
        if (msg !== lastError) console.error("[telegram]", msg.includes("Conflict") ? "Another program is reading this bot's messages. Use a separate bot for Mission Control." : msg);
        lastError = msg;
        await sleep(5000);
      }
    }
  })();

  // Morning summary, once a day.
  setInterval(() => {
    const at = config.telegram.morningSummaryAt;
    if (!at || !chatId()) return;
    const now = new Date();
    const hm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    if (hm < at || kvGet("telegram.lastSummary") === todayISO()) return;
    kvSet("telegram.lastSummary", todayISO());
    call("sendMessage", { chat_id: chatId(), parse_mode: "HTML", text: summaryText(), reply_markup: showAllButton }).catch((e) => console.error("[telegram]", e.message));
  }, 60_000);
}
