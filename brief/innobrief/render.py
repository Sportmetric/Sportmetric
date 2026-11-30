"""Greek text for Telegram (HTML parse mode). Short lines, emoji headings, euro amounts as 1.234,50€."""
from __future__ import annotations

import html
from datetime import date

from .compute import CHANNELS, Calc

DAYS = ["Δευ", "Τρι", "Τετ", "Πεμ", "Παρ", "Σαβ", "Κυρ"]
DAYS_FULL = ["Δευτέρα", "Τρίτη", "Τετάρτη", "Πέμπτη", "Παρασκευή", "Σάββατο", "Κυριακή"]
MONTHS = ["Ιανουάριος", "Φεβρουάριος", "Μάρτιος", "Απρίλιος", "Μάιος", "Ιούνιος", "Ιούλιος", "Αύγουστος",
          "Σεπτέμβριος", "Οκτώβριος", "Νοέμβριος", "Δεκέμβριος"]
CAT_EL = {"Merchandise": "Εμπόρευμα", "Skroutz": "Skroutz", "GS1": "GS1", "Epsilon Net": "Epsilon Net", "Marketing": "Marketing",
          "Shipping": "Μεταφορικά", "Packaging": "Συσκευασία", "Events": "Εκδηλώσεις", "Other": "Λοιπά"}


def eur(v: float) -> str:
    """1234.5 -> '1.234,50€'"""
    neg = v < 0
    s = f"{abs(v):,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")
    return f"{'−' if neg else ''}{s}€"


def n(v: int) -> str:
    return f"{v:,}".replace(",", ".")


def dm(d: date) -> str:
    return f"{d.day}/{d.month}"


def day(d: date) -> str:
    return f"{DAYS[d.weekday()]} {dm(d)}"


def e(s: str) -> str:
    return html.escape(str(s or ""), quote=False)


def arrow(cur: float, avg: float) -> str:
    if avg <= 0 and cur <= 0:
        return ""
    if avg <= 0:
        return "↑"
    ratio = cur / avg
    return "↑" if ratio > 1.05 else "↓" if ratio < 0.95 else "≈"


# ---------------- sections ----------------
def sec_sales(c: Calc) -> list[str]:
    y = c.yesterday()
    t, avg = y["total"], y["week_avg"]
    if t["orders"] == 0 and avg["gross"] == 0:
        return []
    out = [f"📊 <b>Χθες ({day(y['date'])})</b>"]
    if t["orders"] == 0:
        out.append(f"Καμία πώληση · μ.ο. εβδομάδας {eur(avg['gross'])}/μέρα ↓")
        return out
    for ch in CHANNELS:
        r = y["by"][ch]
        if r["orders"]:
            out.append(f"{ch}: {n(r['units'])} τεμ. · {eur(r['gross'])} · κέρδος {eur(r['profit'])}")
    out.append(f"<b>Σύνολο: {n(t['units'])} τεμ. · {eur(t['gross'])} · κέρδος {eur(t['profit'])}</b>")
    out.append(f"{arrow(t['gross'], avg['gross'])} vs μ.ο. εβδομάδας: {eur(avg['gross'])}/μέρα, {_dec(avg['units'])} τεμ./μέρα")
    if y["missing_cost"]:
        out.append("<i>(κάποιο προϊόν δεν έχει κόστος, το κέρδος είναι μεγαλύτερο από το πραγματικό)</i>")
    return out


def _dec(v: float) -> str:
    return f"{v:.1f}".replace(".", ",")


def sec_stock(c: Calc) -> list[str]:
    st = c.stock()
    if not st["variants"]:
        return []
    out = ["📦 <b>Απόθεμα</b> <i>(αποθήκη · Χοντός)</i>"]
    orders = []
    for v in st["variants"]:
        cen = f"{n(v['central'])}{' ⚠️' if v['central_low'] else ''}"
        hon = "—" if v["hondos"] is None else f"{n(v['hondos'])}{' ⚠️' if v['hondos_low'] else ''}"
        extra = f" · +{n(v['incoming'])} έρχονται {dm(v['eta'])}" if v["incoming"] and v["eta"] else (f" · +{n(v['incoming'])} έρχονται" if v["incoming"] else "")
        out.append(f"{v['name']}: {cen} · {hon}{extra}")
        if v["central"] < 0 or (v["hondos"] or 0) < 0:
            out.append("   <i>αρνητικό απόθεμα, έλεγξε τις καταχωρίσεις</i>")
        if v["central_low"] or v["hondos_low"]:
            if v["order"] > 0:
                orders.append(f"⚠️ {v['name']}: <b>Παράγγειλε τώρα: {n(v['order'])} τεμάχια</b>")
            if v["hondos_low"] and v["send_hondos"]:
                orders.append(f"⚠️ {v['name']}: στείλε {n(v['send_hondos'])} στον Χοντό από την αποθήκη")
            elif v["order"] <= 0 and v["incoming"]:
                orders.append(f"⚠️ {v['name']}: χαμηλό, το καλύπτει η παραγγελία που έρχεται")
    return out + orders


def _item(i: dict, red: bool = False, with_day: bool = False) -> str:
    when = ""
    if with_day or red:
        when = f"{day(i['date'])}"
    if i.get("time"):
        when = f"{when} {i['time']}".strip()
    amt = f" · {eur(i['amount'])}" if i.get("amount") is not None else ""
    return f"{'🔴' if red else '•'} {e(i['text'])}{amt}{f' <i>({when})</i>' if when else ''}"


def sec_today(c: Calc, ag: dict) -> list[str]:
    if not ag["today"] and not ag["overdue"]:
        return []
    out = ["✅ <b>Σήμερα</b>"]
    out += [_item(i, red=True) for i in ag["overdue"][:5]]
    if len(ag["overdue"]) > 5:
        out.append(f"🔴 …και {len(ag['overdue']) - 5} ακόμα καθυστερημένες")
    out += [_item(i) for i in ag["today"][:8]]
    return out


def sec_waiting(c: Calc) -> list[str]:
    w = c.waiting()
    if not w:
        return []
    out = ["⏳ <b>Περιμένω απάντηση από</b>"]
    for x in w[:6]:
        out.append(f"• {e(x['contact'])}{' — ' + e(x['about']) if x['about'] else ''} <i>({x['days']} μέρες)</i>")
    return out


def sec_upcoming(c: Calc, ag: dict) -> list[str]:
    if not ag["upcoming"]:
        return []
    return ["📅 <b>Έρχονται (7 μέρες)</b>"] + [_item(i, with_day=True) for i in ag["upcoming"][:8]]


def sec_money(c: Calc) -> list[str]:
    m = c.money()
    cur, prev = m["cur"], m["prev"]
    out = ["💶 <b>Χρήματα</b>"]
    if cur["income"] or cur["expenses"]:
        out.append(f"{MONTHS[cur['first'].month - 1]} ως σήμερα: έσοδα {eur(cur['income'])} · έξοδα {eur(cur['expenses'])}")
    else:
        out.append(f"{MONTHS[cur['first'].month - 1]}: καμία κίνηση ακόμα")
    if prev and (prev["income"] or prev["expenses"]):
        out.append(f"{MONTHS[prev['first'].month - 1]} (έκλεισε): έσοδα {eur(prev['income'])} · έξοδα {eur(prev['expenses'])} · "
                   f"κέρδος πωλήσεων {eur(prev['profit'])}")
    if m["owed"]:
        tot = sum(x["amount"] for x in m["owed"])
        out.append(f"Μου χρωστάνε {eur(tot)}:")
        for x in m["owed"][:5]:
            late = f" 🔴 {x['late_days']} μέρες καθυστέρηση" if x["late_days"] else ""
            out.append(f"• {e(x['who'])} {eur(x['amount'])}{f' ({e(x['ref'])})' if x['ref'] else ''}{late}")
    return out


def daily(c: Calc, warnings: list[str], priority: str | None, now_label: str) -> str:
    sec = c.p.sections
    ag = c.agenda()
    parts: list[list[str]] = [[f"☀️ <b>Καλημέρα · {now_label}</b>"]]
    if sec.get("sales", True):
        parts.append(sec_sales(c))
    if sec.get("stock", True):
        parts.append(sec_stock(c))
    if sec.get("today", True):
        parts.append(sec_today(c, ag))
    if sec.get("waiting", True):
        parts.append(sec_waiting(c))
    if sec.get("upcoming", True):
        parts.append(sec_upcoming(c, ag))
    if sec.get("money", True):
        parts.append(sec_money(c))
    if warnings:
        parts.append([f"⚠️ Δεν φορτώθηκαν δεδομένα από: {e(', '.join(warnings))}"])
    if priority:
        parts.append([f"🎯 <b>Πρώτη προτεραιότητα σήμερα:</b> {e(priority)}"])
    return "\n\n".join("\n".join(p) for p in parts if p)


def failed_only(warnings: list[str], now_label: str) -> str:
    return (f"☀️ <b>Καλημέρα · {now_label}</b>\n\n⚠️ Δεν φορτώθηκαν δεδομένα από: {e(', '.join(warnings))}\n\n"
            "Δεν στέλνω νούμερα σήμερα για να μη δεις λάθος εικόνα. Δοκίμασε /brief σε λίγο.")


def weekly(c: Calc, warnings: list[str], priority: str | None, now_label: str) -> str:
    w = c.week()
    cur, prev = w["cur"], w["prev"]
    t, pt = cur["total"], prev["total"]
    out: list[list[str]] = [[f"🗓 <b>Εβδομάδα {dm(w['start'])}–{dm(w['end'])}</b> · {now_label}"]]
    s = ["📊 <b>Πωλήσεις</b>"]
    for ch in CHANNELS:
        r = cur["by"][ch]
        if r["orders"]:
            s.append(f"{ch}: {n(r['units'])} τεμ. · {eur(r['gross'])} · κέρδος {eur(r['profit'])}")
    s.append(f"<b>Σύνολο: {n(t['units'])} τεμ. · {eur(t['gross'])} · κέρδος {eur(t['profit'])}</b>")
    s.append(f"{arrow(t['gross'], pt['gross'])} vs προηγούμενη εβδομάδα: {eur(pt['gross'])}, {n(pt['units'])} τεμ.")
    if w["top"]:
        s.append("Top: " + ", ".join(f"{e(name)} {q}" for name, q in w["top"]))
    if w["hondos_sold"]:
        s.append(f"Ο Χοντός πούλησε στο ράφι: {n(w['hondos_sold'])} τεμ.")
    out.append(s)
    out.append([f"💸 Έξοδα εβδομάδας: {eur(w['expenses'])}"] + ([f"✅ Εργασίες που έκλεισαν: {w['done_tasks']}"] if w["done_tasks"] else []))
    sec = c.p.sections
    ag = c.agenda()
    if sec.get("stock", True):
        out.append(sec_stock(c))
    if sec.get("today", True):
        out.append(sec_today(c, ag))
    if sec.get("waiting", True):
        out.append(sec_waiting(c))
    if sec.get("upcoming", True):
        out.append(sec_upcoming(c, ag))
    if sec.get("money", True):
        out.append(sec_money(c))
    if warnings:
        out.append([f"⚠️ Δεν φορτώθηκαν δεδομένα από: {e(', '.join(warnings))}"])
    if priority:
        out.append([f"🎯 <b>Πρώτη προτεραιότητα αυτή την εβδομάδα:</b> {e(priority)}"])
    return "\n\n".join("\n".join(p) for p in out if p)


# ---------------- detail views (buttons) ----------------
def detail_stock(c: Calc) -> str:
    st = c.stock()
    out = ["📦 <b>Απόθεμα αναλυτικά</b>", f"<i>Όρια: αποθήκη &lt; {c.p.central_min}, Χοντός &lt; {c.p.hondos_min} · "
           f"παράδοση {c.p.lead_days} μέρες, κάλυψη {c.p.cover_days} μέρες</i>", ""]
    for v in st["variants"]:
        out.append(f"<b>W610 {v['name']}</b>")
        out.append(f"Αποθήκη: {n(v['central'])}" + (f" · Χοντός: {n(v['hondos'])}" if v["hondos"] is not None else " · Χοντός: δεν το έχει"))
        if v["incoming"]:
            out.append(f"Έρχονται: {n(v['incoming'])}" + (f" ({day(v['eta'])})" if v["eta"] else ""))
        out.append(f"Ρυθμός (30 μέρες): {_dec(v['rate30'] * 7)} τεμ./εβδομάδα" +
                   (f" · ράφι Χοντού: {n(v['hondos_sold30'])} τεμ./30 μέρες" if v["hondos"] is not None else ""))
        if v["order"]:
            out.append(f"⚠️ Παράγγειλε τώρα: <b>{n(v['order'])} τεμάχια</b>")
        out.append("")
    if st["others"]:
        out.append("<b>Λοιπά προϊόντα (αποθήκη)</b>")
        out += [f"{e(o['name'])}: {n(o['central'])}" + (f" (+{n(o['incoming'])} έρχονται)" if o["incoming"] else "") for o in st["others"]]
    return "\n".join(out).strip()


def detail_tasks(c: Calc) -> str:
    ag = c.agenda()
    out = ["✅ <b>Εργασίες και υπενθυμίσεις</b>"]
    if ag["overdue"]:
        out += ["", "<b>Καθυστερημένες</b>"] + [_item(i, red=True) for i in ag["overdue"]]
    if ag["today"]:
        out += ["", "<b>Σήμερα</b>"] + [_item(i) for i in ag["today"]]
    if ag["upcoming"]:
        out += ["", "<b>Επόμενες 7 μέρες</b>"] + [_item(i, with_day=True) for i in ag["upcoming"]]
    open_no_date = [x for x in c.db.get("tasks", []) if not x.get("done") and not x.get("due")]
    if open_no_date:
        out += ["", "<b>Χωρίς ημερομηνία</b>"] + [f"• {e(x.get('title'))}" for x in open_no_date[:15]]
    w = c.waiting()
    if w:
        out += ["", "<b>Περιμένω απάντηση</b>"] + [f"• {e(x['contact'])} — {e(x['about'])} ({x['days']} μέρες)" for x in w]
    if len(out) == 1:
        out.append("Τίποτα ανοιχτό. 🎉")
    return "\n".join(out)


def detail_money(c: Calc) -> str:
    m = c.money()
    out = ["💶 <b>Οικονομικά</b>"]
    for row in [m["cur"]] + ([m["prev"]] if m["prev"] else []):
        out += ["", f"<b>{MONTHS[row['first'].month - 1]} {row['first'].year}</b> ({dm(row['first'])}–{dm(row['last'])})",
                f"Έσοδα: {eur(row['income'])} ({row['orders']} παραγγελίες)", f"Κέρδος πωλήσεων: {eur(row['profit'])}",
                f"Έξοδα: {eur(row['expenses'])}"]
        out += [f"   {CAT_EL.get(k, e(k))}: {eur(v)}" for k, v in sorted(row["by_cat"].items(), key=lambda kv: -kv[1])]
    out += ["", "<b>Μου χρωστάνε</b>"]
    out += [f"• {e(x['who'])} {eur(x['amount'])} {e(x['ref'])}" + (f" 🔴 {x['late_days']} μέρες" if x["late_days"] else "") for x in m["owed"]] or ["Κανείς."]
    return "\n".join(out)
