/**
 * Database tables (SQLite via Drizzle).
 *
 * Money is in euros. Selling prices are incl. VAT; unit costs are landed costs excl. VAT.
 * Dates are text "YYYY-MM-DD" (timestamps are ISO strings).
 * Every table has `isDemo`: "Clear demo data" deletes exactly the rows where it is true.
 *
 * After changing this file run `npm run db:generate`; the new migration is applied
 * automatically the next time the server starts.
 */
import { sqliteTable, text, integer, real } from "drizzle-orm/sqlite-core";

const demo = () => integer("is_demo", { mode: "boolean" }).notNull().default(false);

export const products = sqliteTable("products", {
  id: text("id").primaryKey(),
  sku: text("sku").notNull().unique(),
  model: text("model").notNull(),
  color: text("color").notNull().default(""),
  category: text("category").notNull().default("glasses"), // glasses | watch | ring | band
  ean: text("ean").notNull().default(""),
  unitCost: real("unit_cost"), // € excl. VAT, used when there is no purchase history
  price: real("price"), // consumer price, € incl. VAT
  wholesalePrice: real("wholesale_price"), // € incl. VAT
  lowStockThreshold: integer("low_stock_threshold"), // null = config default
  active: integer("active", { mode: "boolean" }).notNull().default(true),
  isDemo: demo(),
});

export const stockMovements = sqliteTable("stock_movements", {
  id: text("id").primaryKey(),
  productId: text("product_id").notNull(),
  date: text("date").notNull(),
  qty: integer("qty").notNull(), // + in, − out (sales are derived from orders)
  kind: text("kind").notNull().default("purchase"), // purchase | adjustment | count
  unitCost: real("unit_cost"),
  note: text("note").notNull().default(""),
  isDemo: demo(),
});

export const factoryOrders = sqliteTable("factory_orders", {
  id: text("id").primaryKey(),
  reference: text("reference").notNull(),
  supplier: text("supplier").notNull().default(""),
  orderedOn: text("ordered_on"),
  eta: text("eta"),
  status: text("status").notNull().default("draft"), // draft | ordered | in_production | in_transit | arrived
  freightCost: real("freight_cost").notNull().default(0),
  note: text("note").notNull().default(""),
  createdBy: text("created_by").notNull().default("me"),
  isDemo: demo(),
});

export const factoryOrderItems = sqliteTable("factory_order_items", {
  id: text("id").primaryKey(),
  factoryOrderId: text("factory_order_id").notNull(),
  productId: text("product_id").notNull(),
  qty: integer("qty").notNull(),
  unitCost: real("unit_cost"),
});

export const orders = sqliteTable("orders", {
  id: text("id").primaryKey(),
  number: text("number").notNull(),
  date: text("date").notNull(),
  channel: text("channel").notNull(), // see config.channels
  customer: text("customer").notNull().default(""),
  status: text("status").notNull().default("paid"), // pending | paid | shipped | delivered | returned | cancelled
  shippingCost: real("shipping_cost").notNull().default(0),
  partnerId: text("partner_id"),
  notes: text("notes").notNull().default(""),
  source: text("source").notNull().default("manual"), // manual | csv | skroutz | control-center | demo
  isDemo: demo(),
});

export const orderItems = sqliteTable("order_items", {
  id: text("id").primaryKey(),
  orderId: text("order_id").notNull(),
  productId: text("product_id").notNull(),
  qty: integer("qty").notNull(),
  unitPrice: real("unit_price").notNull(), // € incl. VAT
});

export const expenses = sqliteTable("expenses", {
  id: text("id").primaryKey(),
  date: text("date").notNull(),
  category: text("category"), // null = waiting for the Treasurer
  description: text("description").notNull().default(""),
  supplier: text("supplier").notNull().default(""),
  amount: real("amount").notNull(), // € incl. VAT
  productId: text("product_id"),
  reviewed: integer("reviewed", { mode: "boolean" }).notNull().default(false),
  source: text("source").notNull().default("manual"),
  isDemo: demo(),
});

export const partners = sqliteTable("partners", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  type: text("type").notNull().default("Retailer"), // Retailer | Corporate | Collaborator | Press
  stage: text("stage").notNull().default("Lead"), // Lead | Contacted | Meeting | Proposal | Won | Lost
  city: text("city").notNull().default(""),
  contactName: text("contact_name").notNull().default(""),
  email: text("email").notNull().default(""),
  phone: text("phone").notNull().default(""),
  nextFollowUp: text("next_follow_up"),
  nextAction: text("next_action").notNull().default(""),
  isDemo: demo(),
});

export const partnerNotes = sqliteTable("partner_notes", {
  id: text("id").primaryKey(),
  partnerId: text("partner_id").notNull(),
  date: text("date").notNull(),
  kind: text("kind").notNull().default("note"), // note | call | email | meeting | order
  text: text("text").notNull(),
  isDemo: demo(),
});

export const posts = sqliteTable("posts", {
  id: text("id").primaryKey(),
  platform: text("platform").notNull().default("Instagram"),
  date: text("date"), // planned / posted date
  title: text("title").notNull(),
  caption: text("caption").notNull().default(""),
  status: text("status").notNull().default("idea"), // idea | filming | editing | scheduled | posted
  productId: text("product_id"),
  createdBy: text("created_by").notNull().default("me"),
  /** Hand-off to the social posting bot: its post id (e.g. "P12"), last known status and links. */
  socialId: text("social_id"),
  socialStatus: text("social_status"),
  socialInfo: text("social_info"),
  isDemo: demo(),
});

export const postMetrics = sqliteTable("post_metrics", {
  id: text("id").primaryKey(),
  postId: text("post_id").notNull(),
  date: text("date").notNull(),
  views: integer("views").notNull().default(0),
  likes: integer("likes").notNull().default(0),
  comments: integer("comments").notNull().default(0),
  saves: integer("saves").notNull().default(0),
  shares: integer("shares").notNull().default(0),
  isDemo: demo(),
});

export const approvals = sqliteTable("approvals", {
  id: text("id").primaryKey(),
  agent: text("agent").notNull(), // treasurer | quartermaster | diplomat | storyteller | analyst
  kind: text("kind").notNull(), // email | reorder | caption | expense_category | expense_flag | summary
  title: text("title").notNull(),
  body: text("body").notNull().default(""),
  payload: text("payload").notNull().default("{}"), // JSON, what happens on Approve
  status: text("status").notNull().default("pending"), // pending | approved | declined | revision | superseded
  note: text("note").notNull().default(""),
  dedupeKey: text("dedupe_key"),
  version: integer("version").notNull().default(1),
  createdAt: text("created_at").notNull(),
  decidedAt: text("decided_at"),
  /** Telegram message that carries this item's buttons (so it can be updated after you decide). */
  telegramMessageId: integer("telegram_message_id"),
  isDemo: demo(),
});

export const agentRuns = sqliteTable("agent_runs", {
  agent: text("agent").primaryKey(),
  lastRun: text("last_run"),
  nextRun: text("next_run"),
  running: integer("running", { mode: "boolean" }).notNull().default(false),
  lastMessage: text("last_message").notNull().default(""),
});

/** Small key/value store for app settings saved from the UI (e.g. the Telegram bot). Lives only in the local database. */
export const kv = sqliteTable("kv", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});
