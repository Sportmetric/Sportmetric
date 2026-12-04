/** HTTP API used by the browser. Every room has one GET that returns everything it shows. */
import { Hono } from "hono";
import { and, desc, eq } from "drizzle-orm";
import { config, type AgentId } from "../../mission.config";
import { addDays, lastMonths, monthKey, todayISO } from "../../shared/dates";
import { db, newId, schema, sqlite } from "../db/client";
import { clearDemo, demoRowCount, seedDemo } from "../db/seed";
import { AGENTS } from "../agents";
import { approve, decline, requestRevision } from "../agents/decide";
import * as telegram from "../notify/telegram";
import * as social from "../notify/socialbot";
import { runAgent } from "../agents/runner";
import { ADAPTERS } from "../adapters";
import { importControlCenterBackup, importExpenses, importInventory, importOrders, importPartners } from "../lib/importers";
import { COUNTED, attentionItems, monthlyRows, orderEconomics, orderGross, orderUnits, productName, productPerformance, stockLevels, topBar, unitCosts } from "../lib/metrics";
import { loadSnapshot } from "../lib/snapshot";

export const api = new Hono();

api.onError((err, c) => {
  console.error(err);
  return c.json({ error: err.message }, 400);
});

// ---------------- shell: top bar, crew, attention ----------------
api.get("/state", (c) => {
  const snap = loadSnapshot();
  const today = todayISO();
  const crew = AGENTS.map((a) => {
    const run = snap.agentRuns.find((r) => r.agent === a.id);
    const pending = snap.approvals.filter((x) => x.agent === a.id && x.status === "pending").length;
    return {
      id: a.id,
      name: a.name,
      role: a.role,
      room: a.room,
      color: a.color,
      status: run?.running ? "working" : pending ? "waiting" : "idle",
      pending,
      lastRun: run?.lastRun ?? null,
      nextRun: run?.nextRun ?? null,
      lastMessage: run?.lastMessage ?? "",
    };
  });
  return c.json({ today, top: topBar(snap, today), attention: attentionItems(snap, today), crew, demoRows: demoRowCount(), hasData: snap.products.length > 0 });
});

// ---------------- revenue ----------------
api.get("/revenue", (c) => {
  const snap = loadSnapshot();
  const today = todayISO();
  const costs = unitCosts(snap);
  const month = monthKey(today);
  const from = addDays(today, -29);
  const days = Array.from({ length: 30 }, (_, i) => addDays(from, i));
  const daily = days.map((d) => ({ date: d, ...Object.fromEntries(config.channels.map((ch) => [ch.id, 0])) })) as Record<string, number | string>[];
  const totals = Object.fromEntries(config.channels.map((ch) => [ch.id, { month: 0, orders: 0, last30: 0 }]));
  for (const o of snap.orders) {
    if (!COUNTED(o)) continue;
    const g = orderGross(o);
    const t = totals[o.channel];
    if (t && monthKey(o.date) === month) {
      t.month += g;
      t.orders++;
    }
    if (o.date >= from) {
      if (t) t.last30 += g;
      const row = daily[days.indexOf(o.date)];
      if (row) row[o.channel] = ((row[o.channel] as number) || 0) + g;
    }
  }
  const prevMonth = monthlyRows(snap, lastMonths(2, today))[0];
  const products = new Map(snap.products.map((p) => [p.id, p]));
  const orders = [...snap.orders]
    .sort((a, b) => b.date.localeCompare(a.date) || b.number.localeCompare(a.number))
    .slice(0, 200)
    .map((o) => ({
      id: o.id,
      number: o.number,
      date: o.date,
      channel: o.channel,
      customer: o.customer,
      status: o.status,
      isDemo: o.isDemo,
      units: orderUnits(o),
      items: o.items.map((i) => `${i.qty}× ${productName(products.get(i.productId))}`).join(", "),
      ...orderEconomics(o, costs),
    }));
  return c.json({ totals, prevMonthRevenue: prevMonth.revenue, prevMonthByChannel: prevMonth.byChannel, daily, orders });
});

api.post("/orders", async (c) => {
  const b = await c.req.json();
  if (!b.items?.length) throw new Error("Add at least one product");
  const id = newId("o");
  const count = (sqlite.prepare("SELECT count(*) n FROM orders").get() as { n: number }).n;
  sqlite.transaction(() => {
    db.insert(schema.orders).values({ id, number: b.number || `IM-M${String(count + 1).padStart(4, "0")}`, date: b.date || todayISO(), channel: b.channel, customer: b.customer ?? "", status: b.status ?? "paid", shippingCost: Number(b.shippingCost) || 0, partnerId: b.partnerId || null, notes: b.notes ?? "" }).run();
    for (const i of b.items) db.insert(schema.orderItems).values({ id: newId("oi"), orderId: id, productId: i.productId, qty: Number(i.qty), unitPrice: Number(i.unitPrice) }).run();
  })();
  return c.json({ id });
});
api.patch("/orders/:id", async (c) => {
  const b = await c.req.json();
  db.update(schema.orders).set(pick(b, ["status", "customer", "date", "channel", "notes", "shippingCost"])).where(eq(schema.orders.id, c.req.param("id"))).run();
  return c.json({ ok: true });
});
api.delete("/orders/:id", (c) => {
  db.delete(schema.orderItems).where(eq(schema.orderItems.orderId, c.req.param("id"))).run();
  db.delete(schema.orders).where(eq(schema.orders.id, c.req.param("id"))).run();
  return c.json({ ok: true });
});

// ---------------- treasury ----------------
api.get("/treasury", (c) => {
  const snap = loadSnapshot();
  const today = todayISO();
  const months = monthlyRows(snap, lastMonths(6, today));
  const byCategory = config.expenseCategories.map((cat) => ({
    id: cat.id,
    label: cat.label,
    months: lastMonths(6, today).map((m) => snap.expenses.filter((e) => e.category === cat.id && monthKey(e.date) === m).reduce((s, e) => s + e.amount, 0)),
  }));
  const uncategorised = snap.expenses.filter((e) => !e.category).reduce((s, e) => s + e.amount, 0);
  const expenses = [...snap.expenses].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 300);
  return c.json({ months, byCategory, uncategorised, expenses, products: productPerformance(snap, addDays(today, -90)) });
});
api.post("/expenses", async (c) => {
  const b = await c.req.json();
  if (!b.date || !Number.isFinite(Number(b.amount))) throw new Error("Date and amount are required");
  db.insert(schema.expenses).values({ id: newId("x"), date: b.date, amount: Number(b.amount), supplier: b.supplier ?? "", description: b.description ?? "", category: b.category || null, reviewed: false }).run();
  return c.json({ ok: true });
});
api.patch("/expenses/:id", async (c) => {
  const b = await c.req.json();
  db.update(schema.expenses).set(pick(b, ["date", "amount", "supplier", "description", "category", "reviewed"])).where(eq(schema.expenses.id, c.req.param("id"))).run();
  return c.json({ ok: true });
});
api.delete("/expenses/:id", (c) => {
  db.delete(schema.expenses).where(eq(schema.expenses.id, c.req.param("id"))).run();
  return c.json({ ok: true });
});

// ---------------- warehouse ----------------
api.get("/warehouse", (c) => {
  const snap = loadSnapshot();
  const stock = stockLevels(snap);
  const costs = unitCosts(snap);
  const vat = config.company.vatRate;
  const products = snap.products
    .map((p) => {
      const cost = costs[p.id];
      const net = p.price != null ? p.price / (1 + vat) : null;
      return { ...p, stock: stock[p.id], avgCost: cost, netPrice: net, unitMargin: net != null && cost != null ? net - cost : null, marginPct: net && cost != null ? (net - cost) / net : null, stockValue: cost != null ? Math.max(stock[p.id].qty, 0) * cost : 0 };
    })
    .sort((a, b) => Number(b.active) - Number(a.active) || a.sku.localeCompare(b.sku));
  const names = new Map(snap.products.map((p) => [p.id, productName(p)]));
  const factoryOrders = [...snap.factoryOrders]
    .sort((a, b) => Number(a.status === "arrived") - Number(b.status === "arrived") || (a.eta ?? "9").localeCompare(b.eta ?? "9"))
    .map((f) => ({ ...f, items: f.items.map((i) => ({ ...i, name: names.get(i.productId) ?? "?" })) }));
  const movements = [...snap.stockMovements].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 30).map((m) => ({ ...m, name: names.get(m.productId) ?? "?" }));
  return c.json({ products, factoryOrders, movements });
});
api.post("/products", async (c) => {
  const b = await c.req.json();
  if (!b.sku || !b.model) throw new Error("SKU and model are required");
  const id = newId("p");
  db.insert(schema.products).values({ id, ...pick(b, ["sku", "model", "color", "category", "ean", "unitCost", "price", "wholesalePrice", "lowStockThreshold"]) } as typeof schema.products.$inferInsert).run();
  if (Number(b.openingStock) > 0) db.insert(schema.stockMovements).values({ id: newId("sm"), productId: id, date: todayISO(), qty: Number(b.openingStock), kind: "purchase", unitCost: b.unitCost ?? null, note: "Opening stock" }).run();
  return c.json({ id });
});
api.patch("/products/:id", async (c) => {
  const b = await c.req.json();
  db.update(schema.products).set(pick(b, ["sku", "model", "color", "category", "ean", "unitCost", "price", "wholesalePrice", "lowStockThreshold", "active"])).where(eq(schema.products.id, c.req.param("id"))).run();
  return c.json({ ok: true });
});
api.post("/stock", async (c) => {
  const b = await c.req.json();
  if (!b.productId || !Number(b.qty)) throw new Error("Pick a product and a quantity");
  db.insert(schema.stockMovements).values({ id: newId("sm"), productId: b.productId, date: b.date || todayISO(), qty: Number(b.qty), kind: b.kind || "adjustment", unitCost: b.unitCost ?? null, note: b.note ?? "" }).run();
  return c.json({ ok: true });
});
api.post("/factory-orders", async (c) => {
  const b = await c.req.json();
  const id = newId("fo");
  db.insert(schema.factoryOrders).values({ id, reference: b.reference || `FO-${todayISO()}`, supplier: b.supplier ?? "", orderedOn: b.orderedOn || todayISO(), eta: b.eta || null, status: b.status || "ordered", freightCost: Number(b.freightCost) || 0, note: b.note ?? "" }).run();
  for (const i of b.items ?? []) db.insert(schema.factoryOrderItems).values({ id: newId("foi"), factoryOrderId: id, productId: i.productId, qty: Number(i.qty), unitCost: i.unitCost === "" || i.unitCost == null ? null : Number(i.unitCost) }).run();
  return c.json({ id });
});
api.patch("/factory-orders/:id", async (c) => {
  const id = c.req.param("id");
  const b = await c.req.json();
  const before = db.select().from(schema.factoryOrders).where(eq(schema.factoryOrders.id, id)).get();
  if (!before) throw new Error("Factory order not found");
  sqlite.transaction(() => {
    db.update(schema.factoryOrders).set(pick(b, ["reference", "supplier", "orderedOn", "eta", "status", "freightCost", "note"])).where(eq(schema.factoryOrders.id, id)).run();
    // Arrival books the stock in, once.
    if (b.status === "arrived" && before.status !== "arrived") {
      const items = db.select().from(schema.factoryOrderItems).where(eq(schema.factoryOrderItems.factoryOrderId, id)).all();
      for (const i of items) db.insert(schema.stockMovements).values({ id: newId("sm"), productId: i.productId, date: todayISO(), qty: i.qty, kind: "purchase", unitCost: i.unitCost, note: `Arrived: ${before.reference}`, isDemo: before.isDemo }).run();
    }
    if (b.status === "ordered" && !before.orderedOn) db.update(schema.factoryOrders).set({ orderedOn: todayISO() }).where(eq(schema.factoryOrders.id, id)).run();
  })();
  return c.json({ ok: true });
});
api.delete("/factory-orders/:id", (c) => {
  db.delete(schema.factoryOrderItems).where(eq(schema.factoryOrderItems.factoryOrderId, c.req.param("id"))).run();
  db.delete(schema.factoryOrders).where(eq(schema.factoryOrders.id, c.req.param("id"))).run();
  return c.json({ ok: true });
});

// ---------------- partners ----------------
api.get("/partners", (c) => {
  const snap = loadSnapshot();
  const today = todayISO();
  const partners = snap.partners
    .map((p) => {
      const orders = snap.orders.filter((o) => o.partnerId === p.id && COUNTED(o));
      return {
        ...p,
        notes: snap.partnerNotes.filter((n) => n.partnerId === p.id).sort((a, b) => b.date.localeCompare(a.date)),
        revenue: orders.reduce((s, o) => s + orderGross(o), 0),
        orders: orders.length,
        due: !!p.nextFollowUp && p.nextFollowUp <= today && p.stage !== "Lost",
      };
    })
    .sort((a, b) => (a.nextFollowUp ?? "9999").localeCompare(b.nextFollowUp ?? "9999"));
  return c.json({ partners, drafts: snap.approvals.filter((a) => a.agent === "diplomat" && a.status === "pending").map((a) => ({ id: a.id, partnerId: JSON.parse(a.payload).partnerId })) });
});
api.post("/partners", async (c) => {
  const b = await c.req.json();
  if (!b.name) throw new Error("Name is required");
  const id = newId("pt");
  db.insert(schema.partners).values({ id, ...pick(b, ["name", "type", "stage", "city", "contactName", "email", "phone", "nextFollowUp", "nextAction"]) } as typeof schema.partners.$inferInsert).run();
  return c.json({ id });
});
api.patch("/partners/:id", async (c) => {
  const b = await c.req.json();
  const id = c.req.param("id");
  const before = db.select().from(schema.partners).where(eq(schema.partners.id, id)).get();
  db.update(schema.partners).set(pick(b, ["name", "type", "stage", "city", "contactName", "email", "phone", "nextFollowUp", "nextAction"])).where(eq(schema.partners.id, id)).run();
  if (before && b.stage && b.stage !== before.stage)
    db.insert(schema.partnerNotes).values({ id: newId("pn"), partnerId: id, date: todayISO(), kind: "note", text: `Stage: ${before.stage} → ${b.stage}`, isDemo: before.isDemo }).run();
  return c.json({ ok: true });
});
api.delete("/partners/:id", (c) => {
  db.delete(schema.partnerNotes).where(eq(schema.partnerNotes.partnerId, c.req.param("id"))).run();
  db.delete(schema.partners).where(eq(schema.partners.id, c.req.param("id"))).run();
  return c.json({ ok: true });
});
api.post("/partners/:id/notes", async (c) => {
  const b = await c.req.json();
  if (!b.text) throw new Error("Write a note first");
  db.insert(schema.partnerNotes).values({ id: newId("pn"), partnerId: c.req.param("id"), date: b.date || todayISO(), kind: b.kind || "note", text: b.text }).run();
  return c.json({ ok: true });
});

// ---------------- content ----------------
api.get("/content", (c) => {
  const snap = loadSnapshot();
  const names = new Map(snap.products.map((p) => [p.id, productName(p)]));
  const posts = snap.posts
    .map((p) => {
      const ms = snap.postMetrics.filter((m) => m.postId === p.id).sort((a, b) => b.date.localeCompare(a.date));
      return { ...p, product: p.productId ? names.get(p.productId) ?? null : null, metrics: ms, latest: ms[0] ?? null };
    })
    .sort((a, b) => (a.date ?? "9999").localeCompare(b.date ?? "9999"));
  return c.json({ posts, products: snap.products.filter((p) => p.active).map((p) => ({ id: p.id, name: productName(p) })) });
});
api.post("/posts", async (c) => {
  const b = await c.req.json();
  if (!b.title) throw new Error("Give the post a title");
  db.insert(schema.posts).values({ id: newId("post"), ...pick(b, ["platform", "date", "title", "caption", "status", "productId"]) } as typeof schema.posts.$inferInsert).run();
  return c.json({ ok: true });
});
api.patch("/posts/:id", async (c) => {
  const b = await c.req.json();
  db.update(schema.posts).set(pick(b, ["platform", "date", "title", "caption", "status", "productId"])).where(eq(schema.posts.id, c.req.param("id"))).run();
  return c.json({ ok: true });
});
api.delete("/posts/:id", (c) => {
  db.delete(schema.postMetrics).where(eq(schema.postMetrics.postId, c.req.param("id"))).run();
  db.delete(schema.posts).where(eq(schema.posts.id, c.req.param("id"))).run();
  return c.json({ ok: true });
});
api.post("/posts/:id/metrics", async (c) => {
  const b = await c.req.json();
  const n = (k: string) => Math.max(0, Math.round(Number(b[k]) || 0));
  db.insert(schema.postMetrics).values({ id: newId("pm"), postId: c.req.param("id"), date: b.date || todayISO(), views: n("views"), likes: n("likes"), comments: n("comments"), saves: n("saves"), shares: n("shares") }).run();
  return c.json({ ok: true });
});

// ---------------- approvals & agents ----------------
api.get("/approvals", (c) => {
  const status = c.req.query("status") || "pending";
  const rows = db
    .select()
    .from(schema.approvals)
    .where(status === "all" ? undefined : eq(schema.approvals.status, status))
    .orderBy(desc(schema.approvals.createdAt))
    .limit(200)
    .all();
  const counts = sqlite.prepare("SELECT status, count(*) n FROM approvals GROUP BY status").all() as { status: string; n: number }[];
  const emails = new Map(db.select({ id: schema.partners.id, email: schema.partners.email }).from(schema.partners).all().map((p) => [p.id, p.email]));
  return c.json({
    items: rows.map((r) => {
      const payload = JSON.parse(r.payload || "{}");
      if (r.kind === "email" && !payload.to) payload.to = emails.get(payload.partnerId) ?? "";
      return { ...r, payload };
    }),
    counts: Object.fromEntries(counts.map((x) => [x.status, x.n])),
  });
});
api.post("/approvals/:id/approve", async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const message = approve(c.req.param("id"), b).message;
  telegram.syncDecision(c.req.param("id"));
  return c.json({ ok: true, message });
});
api.post("/approvals/:id/decline", async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const message = decline(c.req.param("id"), b.note ?? "").message;
  telegram.syncDecision(c.req.param("id"));
  return c.json({ ok: true, message });
});
api.post("/approvals/:id/revise", async (c) => {
  const b = await c.req.json().catch(() => ({}));
  const message = requestRevision(c.req.param("id"), b.note ?? "").message;
  telegram.syncDecision(c.req.param("id"));
  return c.json({ ok: true, message });
});
api.post("/agents/:id/run", (c) => {
  const id = c.req.param("id") as AgentId;
  if (!(id in config.agents)) throw new Error("Unknown agent");
  return c.json(runAgent(id));
});

// ---------------- analytics ----------------
api.get("/analytics", (c) => {
  const snap = loadSnapshot();
  const today = todayISO();
  const months = monthlyRows(snap, lastMonths(12, today)).map((r, i, all) => ({
    ...r,
    aov: r.orders ? r.revenue / r.orders : 0,
    growth: i && all[i - 1].revenue ? (r.revenue - all[i - 1].revenue) / all[i - 1].revenue : null,
  }));
  const since = addDays(today, -90);
  const channelMix = config.channels.map((ch) => {
    const os = snap.orders.filter((o) => COUNTED(o) && o.channel === ch.id && o.date >= since);
    const revenue = os.reduce((s, o) => s + orderGross(o), 0);
    return { id: ch.id, label: ch.label, color: ch.color, revenue, orders: os.length, aov: os.length ? revenue / os.length : 0 };
  });
  const summary = db.select().from(schema.approvals).where(and(eq(schema.approvals.agent, "analyst"))).orderBy(desc(schema.approvals.createdAt)).limit(1).get();
  return c.json({ months, channelMix, best: productPerformance(snap, since).slice(0, 10), summary: summary ?? null });
});

// ---------------- data dock: import, demo, integrations ----------------
api.post("/import/:kind", async (c) => {
  const kind = c.req.param("kind");
  const text = await c.req.text();
  if (kind === "orders") return c.json(importOrders(text));
  if (kind === "expenses") return c.json(importExpenses(text));
  if (kind === "inventory") return c.json(importInventory(text));
  if (kind === "partners") return c.json(importPartners(text));
  if (kind === "backup") return c.json({ counts: importControlCenterBackup(JSON.parse(text)) });
  throw new Error("Unknown import type");
});
const TEMPLATES: Record<string, string> = {
  orders: "order_number,date,channel,customer,sku,qty,unit_price,status,shipping_cost\nIM-2001,2026-11-30,skroutz,Maria K.,IM-W610-BLK,1,149.89,paid,3.5\nIM-2002,2026-11-30,b2b,Company SA,IM-W610-CLR,26,115,pending,15\n",
  expenses: "date,supplier,description,amount,category\n2026-11-30,Skroutz SA,Commission invoice,312.40,Skroutz fees\n2026-11-29,Box Now,Lockers November,64,\n",
  partners: "name,contact_name,email,phone,city,type,stage\nExample Company SA,Maria Papadopoulou,hr@example.gr,2100000000,Athens,Corporate,Lead\n",
  inventory: "sku,model,color,category,ean,unit_cost,price,wholesale_price,stock,low_stock_threshold\nIM-W610-BLK,W610,Black sun lenses,glasses,5214004098016,36,149.89,99,42,10\n",
};
api.get("/templates/:kind", (c) => {
  const t = TEMPLATES[c.req.param("kind")];
  if (!t) return c.notFound();
  c.header("Content-Type", "text/csv");
  c.header("Content-Disposition", `attachment; filename="${c.req.param("kind")}-template.csv"`);
  return c.body(t);
});
api.post("/demo/clear", (c) => {
  clearDemo();
  sqlite.pragma("user_version = 1"); // remember: don't re-seed on the next start
  return c.json({ ok: true });
});
api.post("/demo/load", (c) => {
  clearDemo();
  seedDemo();
  for (const a of AGENTS) runAgent(a.id);
  return c.json({ ok: true });
});
// ---------------- social posting bot (Instagram / TikTok) ----------------
api.get("/social", (c) => c.json(social.status()));
api.post("/social/connect", async (c) => {
  const b = await c.req.json();
  return c.json(await social.connect(b.token ?? "", b.chatId ?? ""));
});
api.post("/social/disconnect", (c) => {
  social.disconnect();
  return c.json({ ok: true });
});
api.post("/social/sync", async (c) => c.json(await social.syncStatuses()));
api.get("/radar", (c) => {
  const r = social.radarData();
  const titles = new Set(db.select({ t: schema.posts.title }).from(schema.posts).all().map((x) => x.t.toLowerCase()));
  return c.json({ ...r, connected: social.status().connected, ideas: r.ideas.map((i: any) => ({ ...i, onBoard: titles.has(String(i.idea ?? "").toLowerCase()) })) });
});
api.post("/posts/:id/send", async (c) => {
  const body = await c.req.parseBody();
  const video = body.video;
  if (!(video instanceof File)) throw new Error("Choose a video file");
  const targets = String(body.targets ?? "")
    .split(",")
    .filter((t): t is "instagram" | "tiktok" => t === "instagram" || t === "tiktok");
  return c.json(await social.sendPost({ postId: c.req.param("id"), video, targets, caption: String(body.caption ?? ""), title: String(body.title ?? ""), when: String(body.when ?? "") }));
});

// ---------------- telegram ----------------
api.get("/telegram", (c) => c.json(telegram.status()));
api.post("/telegram/connect", async (c) => c.json(await telegram.connect((await c.req.json()).token ?? "")));
api.post("/telegram/test", async (c) => {
  await telegram.sendTest();
  return c.json({ ok: true });
});
api.post("/telegram/disconnect", (c) => {
  telegram.disconnect();
  return c.json({ ok: true });
});

api.get("/integrations", (c) => c.json(ADAPTERS.map((a) => ({ id: a.id, name: a.name, env: a.env, configured: a.configured(), canSync: !!a.sync }))));
api.post("/integrations/:id/sync", async (c) => {
  const a = ADAPTERS.find((x) => x.id === c.req.param("id"));
  if (!a?.sync) throw new Error("This integration has nothing to sync");
  return c.json({ message: await a.sync() });
});

function pick(obj: Record<string, unknown>, keys: string[]) {
  const out: Record<string, unknown> = {};
  for (const k of keys) if (k in obj) out[k] = obj[k] === "" && !["caption", "notes", "note", "nextAction", "email", "phone", "city", "contactName", "color", "ean", "description", "supplier", "customer"].includes(k) ? null : obj[k];
  return out as any;
}
