/**
 * InnoMetrics Mission Control: every setting in one place.
 *
 * Change a value here and save. The app picks it up on the next reload
 * (the API server restarts by itself while `npm run dev` is running).
 * No secrets here: API keys go in `.env.local` (see `.env.example`).
 */

export const config = {
  company: {
    brand: "InnoMetrics",
    legalName: "INNOWARE ΜΟΝΟΠΡΟΣΩΠΗ ΙΚΕ",
    currency: "EUR",
    /** Greek VAT. All selling prices are entered including VAT. */
    vatRate: 0.24,
    /** Skroutz marketplace commission on the VAT-exclusive price. */
    skroutzCommission: 0.1054,
    /** Who signs the Diplomat's draft emails (always first person, "I"). */
    signature: { name: "Labros", title: "Co-founder, InnoMetrics" },
    instagram: "@innometrics.wear",
    tiktok: "@innometrics",
  },

  /** Sales channels. `id` is stored in the database; label and colour are for display. */
  channels: [
    { id: "skroutz", label: "Skroutz", color: "#FFB347" },
    { id: "retail", label: "Retail partners", color: "#3EF5C8" },
    { id: "b2b", label: "B2B orders", color: "#FF4FD8" },
    { id: "website", label: "Website", color: "#7AA8FF" },
  ],

  /**
   * Expense categories. `keywords` are used by the Treasurer agent to suggest a
   * category for new expenses (matched against supplier + description, lowercase).
   * `stockPurchase: true` means it is not an operating cost: stock reaches profit
   * as product cost when it is sold.
   */
  expenseCategories: [
    { id: "skroutz_fees", label: "Skroutz fees", keywords: ["skroutz"] },
    { id: "gs1", label: "GS1", keywords: ["gs1", "barcode", "ean"] },
    { id: "software", label: "Accounting / software", keywords: ["epsilon", "accountant", "accounting", "λογιστ", "software", "google workspace", "shopify", "domain", "hosting", "canva", "notion"] },
    { id: "promotion", label: "Promotion", keywords: ["meta", "facebook", "instagram", "tiktok", "ads", "influencer", "promo", "sponsor"] },
    { id: "stock", label: "Stock purchases", keywords: ["alibaba", "factory", "shenzhen", "supplier", "stock"], stockPurchase: true },
    { id: "shipping", label: "Shipping & couriers", keywords: ["acs", "elta", "geniki", "box now", "dhl", "courier", "freight", "customs"] },
    { id: "packaging", label: "Packaging", keywords: ["packaging", "boxes", "κουτ", "print"] },
    { id: "travel", label: "Travel & events", keywords: ["aegean", "hotel", "fuel", "taxi", "event", "expo", "booth"] },
    { id: "other", label: "Other", keywords: [] },
  ],

  inventory: {
    /** Default low-stock threshold per SKU (each SKU can override it in the Warehouse). */
    lowStockThreshold: 8,
    /** Quartermaster: reorder enough to cover this many days of sales... */
    reorderCoverDays: 60,
    /** ...but never less than this many units per SKU (factory minimum). */
    minReorderQty: 20,
    /** Days of sales history used to estimate the daily sales rate. */
    salesWindowDays: 60,
  },

  partners: {
    stages: ["Lead", "Contacted", "Meeting", "Proposal", "Won", "Lost"] as const,
    types: ["Retailer", "Corporate", "Collaborator", "Press"] as const,
  },

  content: {
    platforms: ["Instagram", "TikTok"] as const,
    statuses: ["idea", "filming", "editing", "scheduled", "posted"] as const,
  },

  treasury: {
    /** Treasurer flags an expense that is this many times above the category's usual amount. */
    unusualMultiplier: 2.5,
    /** ...and flags two expenses with the same supplier and amount within this many days. */
    duplicateWindowDays: 7,
  },

  /**
   * The crew. `every` is how often each agent runs while the app is open:
   * "hourly", "daily" (at `at`, local time) or "weekly" (on `weekday`, 1 = Monday).
   * Agents only ever write to the Approvals queue.
   */
  agents: {
    treasurer: { every: "daily", at: "06:00" },
    quartermaster: { every: "daily", at: "06:10" },
    diplomat: { every: "daily", at: "06:20" },
    storyteller: { every: "weekly", weekday: 1, at: "06:30" },
    analyst: { every: "weekly", weekday: 1, at: "06:40" },
    prospector: { every: "daily", at: "06:50" },
  },

  /**
   * Product focus: agents that talk about products (Prospector, Quartermaster, Storyteller)
   * only cover these models. Empty list = all products.
   */
  focusModels: ["W610"] as string[],

  /** Prospector: daily intro emails to companies (corporate gifts). */
  outreach: {
    /** How many companies to draft an email for each day. */
    perDay: 5,
    /** Days after the email before the Diplomat drafts a follow-up. */
    followUpAfterDays: 5,
    /** Signature of the Greek emails (first person singular, "I"). */
    signature: { name: "Λάμπρος", title: "Συνιδρυτής, InnoMetrics" },
  },

  /**
   * Telegram: the crew sends every new draft to your phone with Approve / Revise buttons.
   * Connect it from the Data dock. During quiet hours messages arrive without a sound.
   */
  telegram: {
    quietHours: { from: "23:00", to: "08:30" },
    /** Also send a short morning summary of the numbers at this time ("" to turn off). */
    morningSummaryAt: "08:30",
  },

  /** Brand colours. Also used by Tailwind (see tailwind.config.ts). */
  colors: {
    navy: "#0A0E2E",
    deep: "#140B3A",
    purple: "#3A1470",
    pink: "#FF4FD8",
    magenta: "#D62DFF",
    teal: "#3EF5C8",
    amber: "#FFB347",
    green: "#5CFF8A",
    blue: "#7AA8FF",
    red: "#FF5470",
    ink: "#E9E6FF",
    dim: "#9A93C9",
  },

  server: { port: 8787, databaseFile: "data/mission.db" },
} as const;

export type ChannelId = (typeof config.channels)[number]["id"];
export type ExpenseCategoryId = (typeof config.expenseCategories)[number]["id"];
export type PartnerStage = (typeof config.partners.stages)[number];
export type PartnerType = (typeof config.partners.types)[number];
export type PostStatus = (typeof config.content.statuses)[number];
export type PostPlatform = (typeof config.content.platforms)[number];
export type AgentId = keyof typeof config.agents;

export const channelLabel = (id: string) => config.channels.find((c) => c.id === id)?.label ?? id;
export const channelColor = (id: string) => config.channels.find((c) => c.id === id)?.color ?? config.colors.dim;
export const categoryLabel = (id: string | null) => config.expenseCategories.find((c) => c.id === id)?.label ?? "Uncategorised";
export const isStockPurchase = (id: string | null) => !!config.expenseCategories.find((c) => c.id === id && "stockPurchase" in c);
