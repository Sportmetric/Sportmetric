"use client";
import { Fragment, useMemo, useState, useTransition } from "react";
import { logoutAction, setNotesAction, setStatusAction } from "@/app/(en)/admin/actions";
import { STATUSES, type Lead, type Status } from "@/lib/types";
import { Logo } from "../Logo";

const STATUS_LABEL: Record<Status, string> = {
  new: "Νέο",
  contacted: "Σε επικοινωνία",
  quote_sent: "Προσφορά στάλθηκε",
  won: "Κλείστηκε",
  lost: "Χάθηκε",
};
const STATUS_STYLE: Record<Status, string> = {
  new: "bg-violet-100 text-violet-800",
  contacted: "bg-sky-100 text-sky-800",
  quote_sent: "bg-amber-100 text-amber-800",
  won: "bg-emerald-100 text-emerald-800",
  lost: "bg-zinc-200 text-zinc-600",
};
const DURATION: Record<string, string> = { season: "Σεζόν", annual: "Ετήσια", event: "Event" };
const BRANDING: Record<string, string> = { yes: "Ναι", no: "Όχι", unsure: "Δεν ξέρει" };

const fmtDate = (s: string) =>
  new Date(s).toLocaleString("el-GR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

export function AdminBoard({ leads, error, mode }: { leads: Lead[]; error: string; mode: "supabase" | "local" }) {
  const [filter, setFilter] = useState<Status | "all">("all");
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<string | null>(null);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: leads.length };
    for (const s of STATUSES) c[s] = leads.filter((l) => l.status === s).length;
    return c;
  }, [leads]);

  const rows = leads.filter((l) => {
    if (filter !== "all" && l.status !== filter) return false;
    if (!q) return true;
    const hay = [l.hotel_name, l.country, l.city, l.contact_name, l.email, l.notes].join(" ").toLowerCase();
    return hay.includes(q.toLowerCase());
  });

  function exportCsv() {
    const cols: (keyof Lead)[] = ["created_at", "kind", "status", "hotel_name", "country", "city", "rooms", "contact_name", "contact_role", "email", "phone", "quantity", "duration", "branding", "demo_at", "demo_timezone", "comments", "notes"];
    const csv = [cols.join(","), ...rows.map((r) => cols.map((c) => `"${String(r[c] ?? "").replace(/"/g, '""')}"`).join(","))].join("\n");
    const url = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `hotel-requests-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div lang="el" className="min-h-screen bg-sand-50">
      <header className="bg-brand text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-5">
          <Logo light href="/" />
          <div className="flex items-center gap-3 text-sm">
            <span className="hidden text-white/60 sm:inline">Αιτήματα ξενοδοχείων</span>
            <form action={logoutAction}>
              <button className="rounded-full border border-white/40 px-4 py-1.5 text-xs hover:bg-white/10">Έξοδος</button>
            </form>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-5 py-8">
        {mode === "local" && (
          <p className="mb-6 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
            Δοκιμαστική λειτουργία: δεν έχει συνδεθεί το Supabase, τα αιτήματα αποθηκεύονται μόνο σε αυτόν τον υπολογιστή (.data/leads.json).
          </p>
        )}
        {error && <p className="mb-6 rounded-xl bg-red-50 p-4 text-sm text-red-700">Σφάλμα βάσης δεδομένων: {error}</p>}

        <div className="flex flex-wrap gap-2">
          {(["all", ...STATUSES] as const).map((s) => (
            <button
              key={s}
              onClick={() => setFilter(s)}
              className={`rounded-full px-4 py-2 text-sm transition ${filter === s ? "bg-navy-900 text-white" : "bg-white text-navy-900/70 hover:text-navy-900"}`}
            >
              {s === "all" ? "Όλα" : STATUS_LABEL[s]} <span className="ml-1 opacity-60">{counts[s]}</span>
            </button>
          ))}
        </div>

        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Αναζήτηση ξενοδοχείου, χώρας, email, σημειώσεων…" className="field flex-1" />
          <button onClick={exportCsv} className="btn-outline !py-3">Εξαγωγή CSV</button>
        </div>

        <div className="mt-6 overflow-hidden rounded-2xl bg-white shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="hidden bg-sand-100 text-[11px] uppercase tracking-[0.12em] text-navy-900/55 md:table-header-group">
              <tr>
                <th className="px-5 py-3 font-semibold">Ημερομηνία</th>
                <th className="px-5 py-3 font-semibold">Ξενοδοχείο</th>
                <th className="px-5 py-3 font-semibold">Χώρα</th>
                <th className="px-5 py-3 font-semibold">Τεμάχια</th>
                <th className="px-5 py-3 font-semibold">Κατάσταση</th>
                <th className="px-5 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-navy-900/5">
              {rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-5 py-16 text-center text-navy-900/50">
                    Δεν υπάρχουν αιτήματα ακόμη.
                  </td>
                </tr>
              )}
              {rows.map((l) => (
                <Fragment key={l.id}>
                  <tr className="flex flex-col gap-1 px-5 py-4 md:table-row md:p-0">
                    <td className="text-xs text-navy-900/55 md:px-5 md:py-4 md:text-sm">{fmtDate(l.created_at)}</td>
                    <td className="md:px-5 md:py-4">
                      <button onClick={() => setOpen(open === l.id ? null : l.id)} className="text-left font-semibold hover:text-plum-600">
                        {l.hotel_name}
                      </button>
                      {l.kind === "demo" && <span className="ml-2 rounded-full bg-plum-600 px-2 py-0.5 text-[10px] font-bold uppercase text-white">Demo call</span>}
                      <div className="text-xs text-navy-900/50">{l.contact_name}</div>
                    </td>
                    <td className="text-navy-900/70 md:px-5 md:py-4">{[l.country, l.city].filter(Boolean).join(" · ") || "—"}</td>
                    <td className="md:px-5 md:py-4">{l.quantity ?? "—"}</td>
                    <td className="md:px-5 md:py-4">
                      <StatusSelect lead={l} />
                    </td>
                    <td className="md:px-5 md:py-4 md:text-right">
                      <button onClick={() => setOpen(open === l.id ? null : l.id)} className="text-sm text-plum-600 hover:underline">
                        {open === l.id ? "Κλείσιμο" : l.notes ? "Λεπτομέρειες · 📝" : "Λεπτομέρειες"}
                      </button>
                    </td>
                  </tr>
                  {open === l.id && (
                    <tr className="block bg-sand-50/60 md:table-row">
                      <td colSpan={6} className="block px-5 py-6 md:table-cell">
                        <LeadDetails lead={l} />
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}

function StatusSelect({ lead }: { lead: Lead }) {
  const [pending, start] = useTransition();
  return (
    <select
      defaultValue={lead.status}
      disabled={pending}
      onChange={(e) => start(() => setStatusAction(lead.id, e.target.value as Status))}
      className={`cursor-pointer rounded-full border-0 px-3 py-1.5 text-xs font-semibold outline-none ${STATUS_STYLE[lead.status]} ${pending ? "opacity-50" : ""}`}
    >
      {STATUSES.map((s) => (
        <option key={s} value={s}>
          {STATUS_LABEL[s]}
        </option>
      ))}
    </select>
  );
}

function LeadDetails({ lead: l }: { lead: Lead }) {
  const [notes, setNotes] = useState(l.notes || "");
  const [saved, setSaved] = useState(true);
  const [pending, start] = useTransition();
  const info: [string, React.ReactNode][] = [
    ["Επαφή", `${l.contact_name}${l.contact_role ? " — " + l.contact_role : ""}`],
    ["Email", <a key="e" href={`mailto:${l.email}`} className="text-plum-600 hover:underline">{l.email}</a>],
    [
      "Τηλέφωνο / WhatsApp",
      l.phone ? (
        <span key="p">
          <a href={`tel:${l.phone}`} className="text-plum-600 hover:underline">{l.phone}</a>
          {" · "}
          <a href={`https://wa.me/${l.phone.replace(/[^\d]/g, "")}`} target="_blank" rel="noreferrer" className="text-plum-600 hover:underline">WhatsApp</a>
        </span>
      ) : "—",
    ],
    ["Δωμάτια", l.rooms ?? "—"],
    ["Τεμάχια", l.quantity ?? "—"],
    ["Διάρκεια", DURATION[l.duration || ""] || "—"],
    ["Custom branding", BRANDING[l.branding || ""] || "—"],
    ["Γλώσσα σελίδας", l.lang === "el" ? "Ελληνικά" : "Αγγλικά"],
  ];
  if (l.kind === "demo") info.unshift(["Ζητούμενη ώρα demo", `${l.demo_at} (${l.demo_timezone})`]);

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <div>
        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
          {info.map(([k, v]) => (
            <Fragment key={k}>
              <dt className="text-navy-900/50">{k}</dt>
              <dd>{v}</dd>
            </Fragment>
          ))}
        </dl>
        {l.comments && (
          <div className="mt-5">
            <p className="field-label">Σχόλια πελάτη</p>
            <p className="whitespace-pre-wrap rounded-xl bg-white p-4 text-sm">{l.comments}</p>
          </div>
        )}
      </div>
      <div>
        <p className="field-label">Οι σημειώσεις μου</p>
        <textarea
          value={notes}
          onChange={(e) => {
            setNotes(e.target.value);
            setSaved(false);
          }}
          rows={7}
          placeholder="π.χ. 12/3 μίλησα με τον GM, θέλει προσφορά για 25 τεμ. από Μάιο…"
          className="field resize-y"
        />
        <div className="mt-3 flex items-center gap-3">
          <button
            disabled={pending || saved}
            onClick={() => start(async () => { await setNotesAction(l.id, notes); setSaved(true); })}
            className="btn-primary !px-5 !py-2.5"
          >
            {pending ? "Αποθήκευση…" : "Αποθήκευση σημειώσεων"}
          </button>
          {saved && notes && <span className="text-xs text-emerald-700">✓ Αποθηκεύτηκαν</span>}
        </div>
        <p className="mt-4 text-xs text-navy-900/40">Τελευταία αλλαγή: {fmtDate(l.updated_at || l.created_at)}</p>
      </div>
    </div>
  );
}
