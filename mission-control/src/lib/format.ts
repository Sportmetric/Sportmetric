export * from "../../shared/dates";
const eur = new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR" });
const eur0 = new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const num = new Intl.NumberFormat("en-IE", { maximumFractionDigits: 0 });
export const fmtEur = (v: number | null | undefined) => (v == null || !Number.isFinite(v) ? "—" : eur.format(v));
export const fmtEur0 = (v: number | null | undefined) => (v == null || !Number.isFinite(v) ? "—" : eur0.format(v));
export const fmtNum = (v: number | null | undefined) => (v == null || !Number.isFinite(v) ? "—" : num.format(v));
export const fmtPct = (v: number | null | undefined, d = 0) => (v == null || !Number.isFinite(v) ? "—" : `${(v * 100).toFixed(d)}%`);
export const fmtSignedPct = (v: number | null | undefined) => (v == null || !Number.isFinite(v) ? "—" : `${v >= 0 ? "▲" : "▼"} ${Math.abs(v * 100).toFixed(0)}%`);
export const fmtCompact = (v: number) => (Math.abs(v) >= 1000 ? `€${(v / 1000).toFixed(1)}k` : fmtEur0(v));
export const timeAgo = (iso: string | null) => {
  if (!iso) return "never";
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  if (m < 1440) return `${Math.round(m / 60)} h ago`;
  return `${Math.round(m / 1440)} d ago`;
};
export const timeUntil = (iso: string | null) => {
  if (!iso) return "—";
  const d = new Date(iso);
  const m = Math.round((d.getTime() - Date.now()) / 60000);
  if (m <= 0) return "now";
  if (m < 60) return `in ${m} min`;
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const hm = d.toTimeString().slice(0, 5);
  if (m < 1440 && d.getDate() === new Date().getDate()) return `today ${hm}`;
  if (m < 2880) return `tomorrow ${hm}`;
  return `${days[d.getDay()]} ${hm}`;
};
export function downloadCsv(name: string, rows: (string | number | null | undefined)[][]) {
  const csv = rows.map((r) => r.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["﻿" + csv], { type: "text/csv" }));
  a.download = name;
  a.click();
}
