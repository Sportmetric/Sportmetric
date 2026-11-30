import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { promises as fs } from "fs";
import path from "path";
import { randomUUID } from "crypto";
import type { Lead, NewLead, Status } from "./types";

/**
 * Storage for requests.
 * - With SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY set: everything goes to Supabase (production).
 * - Without them (only on your own computer): requests are kept in .data/leads.json so you can try the site.
 */
const TABLE = "hotel_leads";

let client: SupabaseClient | null = null;
function supabase(): SupabaseClient | null {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  if (!client) client = createClient(url, key, { auth: { persistSession: false } });
  return client;
}

export function storageMode(): "supabase" | "local" {
  return supabase() ? "supabase" : "local";
}

const FILE = path.join(process.cwd(), ".data", "leads.json");
async function readLocal(): Promise<Lead[]> {
  try {
    return JSON.parse(await fs.readFile(FILE, "utf8"));
  } catch {
    return [];
  }
}
async function writeLocal(rows: Lead[]) {
  await fs.mkdir(path.dirname(FILE), { recursive: true });
  await fs.writeFile(FILE, JSON.stringify(rows, null, 2));
}

export async function insertLead(lead: NewLead): Promise<Lead> {
  const db = supabase();
  if (db) {
    const { data, error } = await db.from(TABLE).insert(lead).select().single();
    if (error) throw new Error(error.message);
    return data as Lead;
  }
  if (process.env.VERCEL) throw new Error("Supabase is not configured");
  const now = new Date().toISOString();
  const row: Lead = { ...lead, id: randomUUID(), created_at: now, updated_at: now, status: "new", notes: "" };
  const rows = await readLocal();
  rows.unshift(row);
  await writeLocal(rows);
  return row;
}

export async function listLeads(): Promise<Lead[]> {
  const db = supabase();
  if (db) {
    const { data, error } = await db.from(TABLE).select("*").order("created_at", { ascending: false }).limit(2000);
    if (error) throw new Error(error.message);
    return data as Lead[];
  }
  return readLocal();
}

export async function updateLead(id: string, patch: { status?: Status; notes?: string }) {
  const changes = { ...patch, updated_at: new Date().toISOString() };
  const db = supabase();
  if (db) {
    const { error } = await db.from(TABLE).update(changes).eq("id", id);
    if (error) throw new Error(error.message);
    return;
  }
  const rows = await readLocal();
  const row = rows.find((r) => r.id === id);
  if (row) Object.assign(row, changes);
  await writeLocal(rows);
}
