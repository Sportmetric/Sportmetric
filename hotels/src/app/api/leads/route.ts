import { NextResponse } from "next/server";
import { insertLead } from "@/lib/db";
import { confirmToGuest, notifyTeam } from "@/lib/email";
import type { NewLead } from "@/lib/types";

export const runtime = "nodejs";

const str = (v: unknown, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "") || null;
const int = (v: unknown) => {
  const n = parseInt(String(v ?? ""), 10);
  return Number.isFinite(n) && n >= 0 && n < 100000 ? n : null;
};
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "bad_request" }, { status: 400 });
  }

  // Honeypot: real visitors never see or fill the "website" field; bots do.
  if (body.website) return NextResponse.json({ ok: true });

  const kind = body.kind === "demo" ? "demo" : "quote";
  const lead: NewLead = {
    kind,
    lang: body.lang === "el" ? "el" : "en",
    hotel_name: str(body.hotel_name) || "",
    country: str(body.country),
    city: str(body.city),
    rooms: int(body.rooms),
    contact_name: str(body.contact_name) || "",
    contact_role: str(body.contact_role),
    email: str(body.email) || "",
    phone: str(body.phone, 60),
    quantity: int(body.quantity),
    duration: ["season", "annual", "event"].includes(String(body.duration)) ? String(body.duration) : null,
    branding: ["yes", "no", "unsure"].includes(String(body.branding)) ? String(body.branding) : null,
    comments: str(body.comments, 3000),
    demo_at: kind === "demo" ? str(body.demo_at, 40) : null,
    demo_timezone: kind === "demo" ? str(body.demo_timezone, 60) : null,
  };

  if (!lead.hotel_name || !lead.contact_name || !EMAIL_RE.test(lead.email) || (kind === "demo" && !lead.demo_at)) {
    return NextResponse.json({ ok: false, error: "missing_fields" }, { status: 422 });
  }

  let saved;
  try {
    saved = await insertLead(lead);
  } catch (e) {
    console.error("Could not save lead", e);
    // Still try to email the team so the request is not lost.
    const fallback = { ...lead, id: "unsaved", created_at: new Date().toISOString(), updated_at: "", status: "new" as const, notes: "" };
    const mailed = await notifyTeam(fallback).catch(() => false);
    if (!mailed) return NextResponse.json({ ok: false, error: "server" }, { status: 500 });
    await confirmToGuest(fallback).catch(() => false);
    return NextResponse.json({ ok: true });
  }

  await Promise.allSettled([notifyTeam(saved), confirmToGuest(saved)]);
  return NextResponse.json({ ok: true });
}
