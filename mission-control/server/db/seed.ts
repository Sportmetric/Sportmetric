/**
 * Demo data so every room looks alive on first run. Every row is marked isDemo = true
 * and is removed by "Clear demo data". Dates are relative to today, so the demo never looks stale.
 * Catalogue SKUs, EANs and consumer prices come from dashboard/src/data/seed/products.json;
 * costs, orders, expenses, partners' details and posts are made up.
 */
import { addDays, todayISO } from "../../shared/dates";
import { db, schema, sqlite } from "./client";

let seed = 20261130;
const rand = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const pick = <T>(a: readonly T[]) => a[Math.floor(rand() * a.length)];
const int = (a: number, b: number) => a + Math.floor(rand() * (b - a + 1));
let n = 0;
const id = (p: string) => `demo_${p}_${(++n).toString(36)}`;

const PRODUCTS = [
  ["w610-blk", "IM-W610-BLK", "W610", "Black sun lenses", "glasses", "5214004098016", 36, 149.89, 99, 10],
  ["w610-clr", "IM-W610-CLR", "W610", "Clear anti-blue", "glasses", "5214004098023", 36, 149.89, 99, 10],
  ["w610-phc", "IM-W610-PHC", "W610", "Photochromic", "glasses", "5214004098030", 36, 149.89, 99, 10],
  ["gs05", "IM-GS05", "GS-05", "Black", "glasses", "", 22, 60, 45, null],
  ["gs07", "IM-GS07", "GS-07", "Tortoise", "glasses", "", 22, 60, 45, null],
  ["gs03", "IM-GS03", "GS-03", "Matte black", "glasses", "", 21, 60, 45, null],
  ["qyp2", "IM-QYP2-CYC", "QY-pro 2", "Cycling", "glasses", "", 30, 80, 58, null],
  ["d8tws", "IM-D8TWS", "D8-TWS", "With earbuds", "watch", "", 24, 60, 42, null],
  ["m109", "IM-M109", "m109", "Black", "watch", "", 12, 35, 24, null],
  ["v5-blk", "IM-V5-BLK", "V5", "Black", "watch", "", 17, 50, 34, null],
  ["v5-org", "IM-V5-ORG", "V5", "Orange", "watch", "", 17, 50, 34, null],
  ["y13", "IM-Y13", "Y13", "Silver", "watch", "", 14, 40, 28, null],
  ["r1-blk", "IM-R1-BLK", "R1 Ring", "Black (demo SKU)", "ring", "", 38, 129, 89, 6],
  ["b1-gry", "IM-B1-GRY", "B1 Band", "Graphite (demo SKU)", "band", "", 19, 69, 48, null],
] as const;

/** Relative popularity per SKU (smartglasses sell best). */
const WEIGHT: Record<string, number> = { "w610-blk": 9, "w610-clr": 7, "w610-phc": 8, gs05: 4, gs07: 3, gs03: 3, qyp2: 3, d8tws: 3, m109: 2, "v5-blk": 2, "v5-org": 1, y13: 1, "r1-blk": 2, "b1-gry": 2 };
const weighted = () => {
  const total = Object.values(WEIGHT).reduce((a, b) => a + b, 0);
  let r = rand() * total;
  for (const [k, w] of Object.entries(WEIGHT)) if ((r -= w) < 0) return k;
  return "w610-blk";
};

const FIRST = ["Giorgos", "Maria", "Nikos", "Eleni", "Kostas", "Katerina", "Dimitris", "Sofia", "Yannis", "Anna", "Petros", "Ioanna", "Christos", "Despina"];
const LAST = ["P.", "K.", "M.", "A.", "T.", "S.", "D.", "V."];

export function seedDemo() {
  const today = todayISO();
  const D = (offset: number) => addDays(today, offset);
  const P = (key: string) => `demo_p_${key}`;
  const price: Record<string, { price: number; wholesale: number; cost: number }> = {};

  const tx = sqlite.transaction(() => {
    // ---------- products ----------
    for (const [key, sku, model, color, category, ean, cost, consumer, wholesale, threshold] of PRODUCTS) {
      price[key] = { price: consumer, wholesale, cost };
      db.insert(schema.products).values({ id: P(key), sku, model, color, category, ean, unitCost: cost, price: consumer, wholesalePrice: wholesale, lowStockThreshold: threshold, isDemo: true }).run();
    }

    // ---------- stock purchases ----------
    const opening: Record<string, number> = { "w610-blk": 92, "w610-clr": 110, "w610-phc": 120, gs05: 30, gs07: 45, gs03: 45, qyp2: 40, d8tws: 32, m109: 40, "v5-blk": 30, "v5-org": 12, y13: 25, "r1-blk": 30, "b1-gry": 40 };
    for (const [key, qty] of Object.entries(opening))
      db.insert(schema.stockMovements).values({ id: id("sm"), productId: P(key), date: D(-185), qty, kind: "purchase", unitCost: price[key].cost, note: "Opening factory order (demo)", isDemo: true }).run();
    for (const key of ["w610-blk", "w610-phc", "gs05"])
      db.insert(schema.stockMovements).values({ id: id("sm"), productId: P(key), date: D(-70), qty: 60, kind: "purchase", unitCost: price[key].cost - 1, note: "Re-order before Christmas (demo)", isDemo: true }).run();
    db.insert(schema.stockMovements).values({ id: id("sm"), productId: P("w610-clr"), date: D(-40), qty: -2, kind: "adjustment", note: "2 samples for press (demo)", isDemo: true }).run();

    // ---------- partners ----------
    const partners = [
      { key: "hondos", name: "Hondos Center", type: "Retailer", stage: "Won", city: "Athens", contactName: "Category buyer", nextFollowUp: D(0), nextAction: "Propose Christmas re-order of W610 Photochromic" },
      { key: "plaisio", name: "Plaisio", type: "Retailer", stage: "Proposal", city: "Athens", contactName: "Wearables buyer", nextFollowUp: D(-2), nextAction: "Chase answer on the proposal for 6 stores" },
      { key: "poolsport", name: "Pool Sport", type: "Retailer", stage: "Meeting", city: "Thessaloniki", contactName: "Store owner", nextFollowUp: D(3), nextAction: "Bring QY-pro 2 samples to the meeting" },
      { key: "kallistos", name: "Kallistos Optics", type: "Retailer", stage: "Contacted", city: "Patras", contactName: "Optician", nextFollowUp: D(-1), nextAction: "Send catalogue and wholesale prices" },
      { key: "public", name: "Public", type: "Retailer", stage: "Lead", city: "Athens", contactName: "", nextFollowUp: D(6), nextAction: "Find the right buyer on LinkedIn" },
      { key: "novatech", name: "Nova Tech SA (demo)", type: "Corporate", stage: "Won", city: "Athens", contactName: "HR manager", nextFollowUp: D(10), nextAction: "Ask about Easter gifts" },
      { key: "aegeanlog", name: "Aegean Logistics (demo)", type: "Corporate", stage: "Proposal", city: "Piraeus", contactName: "Office manager", nextFollowUp: D(0), nextAction: "Confirm 26 W610 for Christmas gifts with logo box" },
      { key: "runclub", name: "Athens Run Club (demo)", type: "Collaborator", stage: "Meeting", city: "Athens", contactName: "Coach", nextFollowUp: D(4), nextAction: "Plan a Sunday run with QY-pro 2 demo pairs" },
      { key: "creator", name: "@techwithdespina (demo)", type: "Collaborator", stage: "Contacted", city: "Athens", contactName: "Despina", nextFollowUp: D(-3), nextAction: "Send W610 for an unboxing reel" },
      { key: "kpmgdemo", name: "Atlas Consulting (demo)", type: "Corporate", stage: "Lead", city: "Athens", contactName: "Eleni", email: "eleni@atlas-demo.gr", nextFollowUp: null, nextAction: "" },
      { key: "bankdemo", name: "Aigaion Bank (demo)", type: "Corporate", stage: "Lead", city: "Athens", contactName: "HR team", email: "", nextFollowUp: null, nextAction: "" },
      { key: "shipdemo", name: "Poseidon Shipping (demo)", type: "Corporate", stage: "Lead", city: "Piraeus", contactName: "Nikos", email: "nikos@poseidon-demo.gr", nextFollowUp: null, nextAction: "" },
      { key: "techgear", name: "TechGear.gr (demo)", type: "Press", stage: "Lead", city: "Online", contactName: "Editor", nextFollowUp: D(8), nextAction: "Pitch a smartglasses gift guide" },
      { key: "insider", name: "Insider.gr (demo)", type: "Press", stage: "Lost", city: "Online", contactName: "Editor", nextFollowUp: null, nextAction: "" },
    ];
    for (const p of partners) {
      const { key, ...rest } = p;
      db.insert(schema.partners).values({ id: `demo_pt_${key}`, email: "", phone: "", ...rest, isDemo: true }).run();
      db.insert(schema.partnerNotes).values({ id: id("pn"), partnerId: `demo_pt_${key}`, date: D(-int(8, 40)), kind: "email", text: "First contact: sent intro and catalogue (demo).", isDemo: true }).run();
      if (p.stage !== "Lead" && p.stage !== "Contacted")
        db.insert(schema.partnerNotes).values({ id: id("pn"), partnerId: `demo_pt_${key}`, date: D(-int(1, 7)), kind: "meeting", text: "Good meeting, interested in smartglasses for the holidays (demo).", isDemo: true }).run();
    }

    // ---------- orders ----------
    let num = 1000;
    const addOrder = (date: string, channel: string, customer: string, lines: [string, number, number][], extra: Partial<typeof schema.orders.$inferInsert> = {}) => {
      const oid = id("o");
      const status = extra.status ?? (date >= D(-1) ? pick(["pending", "paid"]) : date >= D(-5) ? "shipped" : rand() < 0.03 ? "returned" : "delivered");
      db.insert(schema.orders).values({ id: oid, number: `IM-${++num}`, date, channel, customer, status, shippingCost: channel === "skroutz" || channel === "website" ? 3.5 : 0, source: "demo", isDemo: true, ...extra }).run();
      for (const [key, qty, unitPrice] of lines) db.insert(schema.orderItems).values({ id: id("oi"), orderId: oid, productId: P(key), qty, unitPrice }).run();
    };
    for (let d = -180; d <= 0; d++) {
      const date = D(d);
      const season = d > -35 ? 1.8 : 1; // pre-Christmas rush
      const skroutz = Math.round(rand() * 2.4 * season);
      for (let i = 0; i < skroutz; i++) {
        const k = weighted();
        addOrder(date, "skroutz", `${pick(FIRST)} ${pick(LAST)}`, [[k, 1, price[k].price]]);
      }
      if (rand() < 0.45 * season) {
        const k = weighted();
        addOrder(date, "website", `${pick(FIRST)} ${pick(LAST)}`, [[k, rand() < 0.15 ? 2 : 1, price[k].price]]);
      }
      if (d % 14 === 0)
        addOrder(date, "retail", "Hondos Center", [["w610-blk", int(4, 8), price["w610-blk"].wholesale], ["w610-phc", int(3, 6), price["w610-phc"].wholesale]], { partnerId: "demo_pt_hondos", shippingCost: 8 });
      if (d === -95) addOrder(date, "b2b", "Nova Tech SA (demo)", [["d8tws", 15, 52]], { partnerId: "demo_pt_novatech", shippingCost: 12 });
      if (d === -12) addOrder(date, "b2b", "Nova Tech SA (demo)", [["w610-clr", 26, 115]], { partnerId: "demo_pt_novatech", shippingCost: 15, notes: "26 glasses for Christmas gifts, logo on box (demo)" });
    }
    addOrder(D(-3), "b2b", "Aegean Logistics (demo)", [["gs05", 10, 50]], { status: "pending", partnerId: "demo_pt_aegeanlog", notes: "Waiting for payment (demo)" });

    // ---------- factory orders ----------
    const fo1 = id("fo");
    db.insert(schema.factoryOrders).values({ id: fo1, reference: "SZ-2611", supplier: "Shenzhen factory (demo)", orderedOn: D(-24), eta: D(2), status: "in_transit", freightCost: 180, isDemo: true }).run();
    for (const [key, qty] of [["w610-clr", 80], ["qyp2", 30]] as const) db.insert(schema.factoryOrderItems).values({ id: id("foi"), factoryOrderId: fo1, productId: P(key), qty, unitCost: price[key].cost }).run();
    const fo2 = id("fo");
    db.insert(schema.factoryOrders).values({ id: fo2, reference: "SZ-2612", supplier: "Shenzhen factory (demo)", orderedOn: D(-6), eta: D(20), status: "in_production", freightCost: 140, isDemo: true }).run();
    db.insert(schema.factoryOrderItems).values({ id: id("foi"), factoryOrderId: fo2, productId: P("r1-blk"), qty: 40, unitCost: 37 }).run();

    // ---------- expenses ----------
    const addExp = (date: string, category: string | null, description: string, supplier: string, amount: number, reviewed = true) =>
      db.insert(schema.expenses).values({ id: id("x"), date, category, description, supplier, amount, reviewed, source: "demo", isDemo: true }).run();
    for (let m = 6; m >= 0; m--) {
      const base = -m * 30;
      if (base - 2 > -185) {
        addExp(D(base - 2), "skroutz_fees", "Skroutz commission invoice", "Skroutz SA", Math.round(260 + rand() * 180));
        addExp(D(base - 3), "software", "Accounting & invoicing software", "Epsilon Net", 62);
        addExp(D(base - 4), "software", "Accountant monthly fee", "Accounting office", 150);
        addExp(D(base - 6), "promotion", "Instagram & TikTok ads", "Meta Platforms", Math.round(120 + rand() * 160));
        addExp(D(base - 9), "shipping", "Courier invoice", "ACS Courier", Math.round(90 + rand() * 60));
        if (m % 2 === 0) addExp(D(base - 11), "packaging", "Gift boxes", "Print shop", Math.round(60 + rand() * 50));
        if (m % 3 === 1) addExp(D(base - 14), "travel", "Retail meetings Thessaloniki", "Aegean Airlines", Math.round(140 + rand() * 80));
      }
    }
    addExp(D(-180), "gs1", "GS1 annual membership (EAN codes)", "GS1 Association Greece", 248);
    addExp(D(-185), "stock", "Opening factory order", "Shenzhen factory", 26800);
    addExp(D(-70), "stock", "Re-order before Christmas", "Shenzhen factory", 5640);
    addExp(D(-24), "stock", "Factory order SZ-2611", "Shenzhen factory", 3780);
    // New, not yet categorised (the Treasurer picks these up) and one unusual amount.
    addExp(D(-1), null, "TikTok promoted video", "TikTok Ads", 85, false);
    addExp(D(-1), null, "Box Now lockers November", "Box Now", 64, false);
    addExp(D(0), null, "Domain + hosting renewal", "Papaki", 38, false);
    addExp(D(-2), "promotion", "Influencer package (Christmas)", "Meta Platforms", 1450, false);

    // ---------- content ----------
    const posts: [number, string, string, string, string | null, [number, number, number, number, number] | null][] = [
      [-20, "Instagram", "W610 unboxing: music without earbuds", "posted", "w610-blk", [18400, 920, 64, 210, 88]],
      [-16, "TikTok", "POV: you take a call on your sunglasses", "posted", "w610-blk", [64200, 4100, 230, 610, 940]],
      [-12, "Instagram", "Photochromic lenses: indoor vs outdoor", "posted", "w610-phc", [9800, 510, 31, 140, 40]],
      [-8, "TikTok", "Cycling with QY-pro 2 on Parnitha", "posted", "qyp2", [22100, 1300, 77, 190, 210]],
      [-4, "Instagram", "Gift guide: 3 wearables under €150", "posted", null, [12700, 680, 45, 390, 120]],
      [1, "Instagram", "Corporate gifts with your logo on the box", "scheduled", "w610-clr", null],
      [0, "TikTok", "Anti-blue light test at the office", "scheduled", "w610-clr", null],
      [3, "TikTok", "Ring vs watch: which sleep tracker?", "editing", "r1-blk", null],
      [5, "Instagram", "Behind the scenes: Hondos display", "filming", "w610-phc", null],
      [null as unknown as number, "TikTok", "Smartglasses at the gym? Myth vs fact", "idea", "gs05", null],
      [null as unknown as number, "Instagram", "Customer reviews carousel", "idea", null, null],
    ];
    for (const [offset, platform, title, status, key, m] of posts) {
      const pid = id("post");
      db.insert(schema.posts).values({ id: pid, platform, date: offset == null ? null : D(offset), title, status, productId: key ? P(key) : null, caption: "", isDemo: true }).run();
      if (m) db.insert(schema.postMetrics).values({ id: id("pm"), postId: pid, date: D(offset + 3), views: m[0], likes: m[1], comments: m[2], saves: m[3], shares: m[4], isDemo: true }).run();
    }
  });
  tx();
}

/** Deletes every row marked as demo, plus agent drafts made from demo data. */
export function clearDemo() {
  sqlite.transaction(() => {
    sqlite.exec(`
      DELETE FROM order_items WHERE order_id IN (SELECT id FROM orders WHERE is_demo = 1);
      DELETE FROM factory_order_items WHERE factory_order_id IN (SELECT id FROM factory_orders WHERE is_demo = 1);
      DELETE FROM orders WHERE is_demo = 1;
      DELETE FROM factory_orders WHERE is_demo = 1;
      DELETE FROM stock_movements WHERE is_demo = 1;
      DELETE FROM expenses WHERE is_demo = 1;
      DELETE FROM partner_notes WHERE is_demo = 1;
      DELETE FROM partners WHERE is_demo = 1;
      DELETE FROM post_metrics WHERE is_demo = 1;
      DELETE FROM posts WHERE is_demo = 1;
      DELETE FROM products WHERE is_demo = 1;
      DELETE FROM approvals WHERE is_demo = 1;
      UPDATE agent_runs SET last_run = NULL, last_message = '';
    `);
  })();
}

export const demoRowCount = () => (sqlite.prepare("SELECT (SELECT count(*) FROM orders WHERE is_demo=1) + (SELECT count(*) FROM products WHERE is_demo=1) AS n").get() as { n: number }).n;
export const isEmpty = () => (sqlite.prepare("SELECT (SELECT count(*) FROM products) + (SELECT count(*) FROM orders) + (SELECT count(*) FROM partners) AS n").get() as { n: number }).n === 0;
