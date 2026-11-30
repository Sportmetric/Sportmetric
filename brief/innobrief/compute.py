"""The numbers behind the brief. No formatting here: render.py turns these into Greek text.

Rules follow the Control Center (dashboard/src/lib/calc.ts) so both show the same figures:
  profit per order = gross/(1+VAT) - Skroutz fee - qty x average purchase cost - shipping
  central stock    = purchases + adjustments - units in orders (not cancelled/returned)
                     - units moved to Hondos (hondosTransfers)
  Hondos stock     = units Hondos bought (orders to Hondos) + transfers - Hondos sell-through
"""
from __future__ import annotations

import math
from dataclasses import dataclass, field
from datetime import date, datetime, timedelta
from typing import Any

# The three W610 variants the brief watches, by EAN (fallback: product id).
VARIANTS = [
    ("Sunglass", "5214004098016", "w610-black"),
    ("Clear anti-blue", "5214004098023", "w610-clear"),
    ("Photochromic", "5214004098030", "w610-photochromic"),
]
CHANNELS = ["Skroutz", "Χοντός", "B2B", "DM"]


@dataclass
class Prefs:
    send_time: str = "09:00"
    hondos_min: int = 5
    central_min: int = 10
    lead_days: int = 15  # factory delivery time
    cover_days: int = 30  # how many days of sales an order should cover after it arrives
    waiting_days: int = 3
    sections: dict[str, bool] = field(default_factory=lambda: {k: True for k in SECTION_KEYS})


SECTION_KEYS = ["sales", "stock", "today", "waiting", "upcoming", "money"]


def _d(s: Any) -> date | None:
    if not s:
        return None
    try:
        return date.fromisoformat(str(s)[:10])
    except ValueError:
        return None


def counted(o: dict) -> bool:
    return o.get("status") not in ("Cancelled", "Returned")


class Calc:
    def __init__(self, db: dict, today: date, prefs: Prefs):
        self.db, self.today, self.p = db, today, prefs
        self.s = db.get("settings") or {}
        self.vat = float(self.s.get("vatRate", 0.24))
        self.comm = float(self.s.get("skroutzCommission", 0.1054))
        self.products = {p["id"]: p for p in db.get("products", [])}
        self.hondos_ids = {
            p["id"] for p in db.get("partners", []) if any(k in p.get("name", "").lower() for k in ("hondos", "χοντ"))
        } or {"hondos-center"}
        self.variant_ids = {}
        for name, ean, fallback in VARIANTS:
            pid = next((p["id"] for p in db.get("products", []) if p.get("ean") == ean), fallback)
            self.variant_ids[name] = pid
        self.costs = self._unit_costs()

    # ---------- orders ----------
    def is_hondos(self, o: dict) -> bool:
        return o.get("partnerId") in self.hondos_ids or any(k in (o.get("customer") or "").lower() for k in ("hondos", "χοντ"))

    def channel(self, o: dict) -> str:
        if o.get("channel") == "Skroutz":
            return "Skroutz"
        if self.is_hondos(o):
            return "Χοντός"
        if o.get("channel") == "Direct":
            return "DM"
        return "B2B"

    def _unit_costs(self) -> dict[str, float | None]:
        acc: dict[str, list[float]] = {}
        for m in self.db.get("stockMovements", []):
            if m.get("type") == "purchase" and m.get("unitCost") is not None and m.get("qty", 0) > 0:
                a = acc.setdefault(m["productId"], [0.0, 0.0])
                a[0] += m["qty"]
                a[1] += m["qty"] * m["unitCost"]
        return {pid: (acc[pid][1] / acc[pid][0] if pid in acc and acc[pid][0] else p.get("cost")) for pid, p in self.products.items()}

    def economics(self, o: dict) -> dict:
        gross = sum(i["qty"] * i["unitPrice"] for i in o.get("items", []))
        net = gross / (1 + self.vat)
        fee = gross * self.comm / (1 + self.vat) if o.get("channel") == "Skroutz" else 0.0
        missing = False
        if o.get("costOverride") is not None:
            cost = float(o["costOverride"])
        else:
            cost = 0.0
            for i in o.get("items", []):
                c = self.costs.get(i["productId"])
                if c is None:
                    missing = True
                cost += i["qty"] * (c or 0)
        profit = net - fee - cost - float(o.get("shippingCost") or 0)
        units = sum(i["qty"] for i in o.get("items", []))
        return {"gross": gross, "profit": profit, "units": units, "missing_cost": missing}

    def orders_between(self, start: date, end: date) -> list[dict]:
        """Counted orders with start <= date <= end."""
        return [o for o in self.db.get("orders", []) if counted(o) and (d := _d(o.get("date"))) and start <= d <= end]

    def sales(self, start: date, end: date) -> dict:
        by = {c: {"orders": 0, "units": 0, "gross": 0.0, "profit": 0.0} for c in CHANNELS}
        missing_cost = False
        for o in self.orders_between(start, end):
            e = self.economics(o)
            row = by[self.channel(o)]
            row["orders"] += 1
            row["units"] += e["units"]
            row["gross"] += e["gross"]
            row["profit"] += e["profit"]
            missing_cost |= e["missing_cost"]
        tot = {k: sum(r[k] for r in by.values()) for k in ("orders", "units", "gross", "profit")}
        return {"by": by, "total": tot, "missing_cost": missing_cost}

    def yesterday(self) -> dict:
        y = self.today - timedelta(days=1)
        cur = self.sales(y, y)
        prev = self.sales(y - timedelta(days=7), y - timedelta(days=1))  # the 7 days before yesterday
        avg = {k: prev["total"][k] / 7 for k in ("units", "gross", "profit")}
        return {"date": y, **cur, "week_avg": avg}

    # ---------- stock ----------
    def stock(self) -> dict:
        prods = self.products
        central = {pid: 0 for pid in prods}
        incoming: dict[str, int] = {pid: 0 for pid in prods}
        next_eta: dict[str, date] = {}
        for m in self.db.get("stockMovements", []):
            if m.get("productId") in central:
                central[m["productId"]] += m.get("qty", 0)
        hondos = {pid: 0 for pid in prods}
        hondos_carried: set[str] = set()
        for o in self.db.get("orders", []):
            if not counted(o):
                continue
            for i in o.get("items", []):
                if i["productId"] in central:
                    central[i["productId"]] -= i["qty"]
                    if self.is_hondos(o):
                        hondos[i["productId"]] += i["qty"]
                        hondos_carried.add(i["productId"])
        for t in self.db.get("hondosTransfers", []):
            pid = t.get("productId")
            if pid in central:
                central[pid] -= t.get("qty", 0)
                hondos[pid] += t.get("qty", 0)
                hondos_carried.add(pid)
        for s in self.db.get("hondosSales", []):
            if s.get("productId") in hondos:
                hondos[s["productId"]] -= s.get("qty", 0)
        for sh in self.db.get("shipments", []):
            if sh.get("status") == "Arrived":
                continue
            eta = _d(sh.get("eta"))
            for i in sh.get("items", []):
                if i["productId"] in incoming:
                    incoming[i["productId"]] += i["qty"]
                    if eta and (i["productId"] not in next_eta or eta < next_eta[i["productId"]]):
                        next_eta[i["productId"]] = eta

        # Units leaving the central warehouse per day over the last 30 days (orders + moves to Hondos).
        since = self.today - timedelta(days=30)
        out30 = {pid: 0 for pid in prods}
        for o in self.orders_between(since, self.today):
            for i in o.get("items", []):
                if i["productId"] in out30:
                    out30[i["productId"]] += i["qty"]
        for t in self.db.get("hondosTransfers", []):
            if (d := _d(t.get("date"))) and d >= since and t.get("productId") in out30:
                out30[t["productId"]] += t.get("qty", 0)
        hsold30 = {pid: 0 for pid in prods}
        for s in self.db.get("hondosSales", []):
            if (d := _d(s.get("date"))) and d >= since and s.get("productId") in hsold30:
                hsold30[s["productId"]] += s.get("qty", 0)

        rows = []
        for name, _, _ in VARIANTS:
            pid = self.variant_ids[name]
            if pid not in prods:
                continue
            c, h, inc = central[pid], hondos[pid], incoming[pid]
            carries = pid in hondos_carried
            rate = out30[pid] / 30
            central_low = c < self.p.central_min
            hondos_low = carries and h < self.p.hondos_min
            # Each location needs enough for the factory lead time plus `cover_days` of sales, plus its minimum.
            days = self.p.lead_days + self.p.cover_days
            target_c = math.ceil(rate * days) + self.p.central_min
            need_c = max(0, target_c - c - inc) if central_low else 0
            target_h = math.ceil(hsold30[pid] / 30 * days) + self.p.hondos_min
            need_h = max(0, target_h - h) if hondos_low else 0
            spare = max(0, c + inc - target_c)  # what the warehouse can give Hondos without dropping below its own target
            from_central = min(need_h, max(0, c - self.p.central_min))  # can go to Hondos today
            factory_h = max(0, need_h - spare)
            rows.append({
                "name": name, "pid": pid, "central": c, "hondos": h if carries else None, "incoming": inc,
                "eta": next_eta.get(pid), "rate30": rate, "hondos_sold30": hsold30[pid],
                "central_low": central_low, "hondos_low": hondos_low,
                "order": need_c + factory_h, "send_hondos": from_central,
            })
        others = [
            {"name": self._pname(pid), "central": q, "incoming": incoming[pid]}
            for pid, q in central.items()
            if pid not in self.variant_ids.values() and (q or incoming[pid])
        ]
        return {"variants": rows, "others": others}

    def _pname(self, pid: str) -> str:
        p = self.products.get(pid) or {}
        return f"{p.get('model', pid)}{(' ' + p['variant']) if p.get('variant') else ''}"

    # ---------- tasks, reminders, deadlines ----------
    def agenda(self) -> dict:
        t = self.today
        today, overdue, upcoming = [], [], []
        horizon = t + timedelta(days=7)

        def put(d: date | None, text: str, kind: str, time_: str | None = None, amount: float | None = None):
            if d is None:
                return
            item = {"date": d, "text": text, "kind": kind, "time": time_, "amount": amount}
            if d < t:
                overdue.append(item)
            elif d == t:
                today.append(item)
            elif d <= horizon:
                upcoming.append(item)

        for x in self.db.get("tasks", []):
            if not x.get("done"):
                put(_d(x.get("due")), x.get("title", ""), "task")
        for r in self.db.get("reminders", []):
            if not r.get("done"):
                at = str(r.get("at") or "")
                put(_d(at), r.get("text", ""), "reminder", at[11:16] or None)
        for p in self.db.get("partners", []):
            if p.get("nextFollowUp"):
                put(_d(p["nextFollowUp"]), f"{p.get('name')}: {p.get('nextAction') or 'επόμενη επαφή'}", "partner")
        for e in self.db.get("events", []):
            if not e.get("done"):
                d = _d(e.get("date"))
                if d and d >= t:  # past events are not "overdue tasks"
                    amt = float(e["amount"]) if e.get("amount") is not None else None
                    put(d, e.get("text", ""), e.get("kind", "other"), str(e.get("date"))[11:16] or None, amt)
        for sh in self.db.get("shipments", []):
            d = _d(sh.get("eta"))
            if sh.get("status") != "Arrived" and d and d >= t:
                units = sum(i["qty"] for i in sh.get("items", []))
                put(d, f"Παράδοση από {sh.get('supplier', 'εργοστάσιο')} ({units} τεμ.)", "delivery")
        for q in self.db.get("quotes", []):
            d = _d(q.get("validUntil"))
            if q.get("status") == "Sent" and d and d >= t:
                put(d, f"Λήγει η προσφορά {q.get('number', '')} ({q.get('client', '')})", "quote")
        for inv in self.db.get("invoices", []):
            d = _d(inv.get("dueDate"))
            if not inv.get("paid") and d and d >= t:
                put(d, f"Πληρωμή τιμολογίου {inv.get('number', '')} από {inv.get('partner', '')}", "payment",
                    amount=float(inv.get("amount") or 0))
        key = lambda i: (i["date"], i["time"] or "")
        return {"today": sorted(today, key=key), "overdue": sorted(overdue, key=key), "upcoming": sorted(upcoming, key=key)}

    def waiting(self) -> list[dict]:
        cutoff = self.today - timedelta(days=self.p.waiting_days)
        out = []
        for f in self.db.get("followups", []):
            sent = _d(f.get("sentAt"))
            if sent and not f.get("repliedAt") and not f.get("closed") and sent <= cutoff:
                out.append({"contact": f.get("contact", ""), "about": f.get("about", ""), "days": (self.today - sent).days})
        return sorted(out, key=lambda x: -x["days"])

    # ---------- money ----------
    def month(self, first: date, last: date) -> dict:
        exp = [x for x in self.db.get("expenses", []) if (d := _d(x.get("date"))) and first <= d <= last]
        by_cat: dict[str, float] = {}
        for x in exp:
            by_cat[x.get("category", "Other")] = by_cat.get(x.get("category", "Other"), 0) + float(x.get("amount") or 0)
        s = self.sales(first, last)
        expenses = sum(by_cat.values())
        return {"first": first, "last": last, "income": s["total"]["gross"], "expenses": expenses,
                "profit": s["total"]["profit"], "by_cat": by_cat, "orders": s["total"]["orders"]}

    def money(self) -> dict:
        t = self.today
        first = t.replace(day=1)
        cur = self.month(first, t)
        prev = None
        if t.day <= 3:  # early in the month: also show how last month closed
            last_prev = first - timedelta(days=1)
            prev = self.month(last_prev.replace(day=1), last_prev)
        owed = []
        for inv in self.db.get("invoices", []):
            if not inv.get("paid"):
                due = _d(inv.get("dueDate"))
                owed.append({"who": inv.get("partner", ""), "ref": inv.get("number", ""), "amount": float(inv.get("amount") or 0),
                             "late_days": (t - due).days if due and due < t else 0})
        for o in self.db.get("orders", []):
            # "Pending" = not paid yet (the Control Center statuses go Pending -> Paid -> Shipped -> Delivered).
            if o.get("status") == "Pending" and o.get("channel") != "Skroutz" and o.get("partnerId"):
                owed.append({"who": o.get("customer", ""), "ref": o.get("number", ""), "amount": self.economics(o)["gross"], "late_days": 0})
        return {"cur": cur, "prev": prev, "owed": sorted(owed, key=lambda x: -x["amount"])}

    # ---------- weekly ----------
    def week(self) -> dict:
        end = self.today - timedelta(days=1)
        start = end - timedelta(days=6)
        cur = self.sales(start, end)
        prev = self.sales(start - timedelta(days=7), start - timedelta(days=1))
        units_by_variant: dict[str, int] = {}
        for o in self.orders_between(start, end):
            for i in o.get("items", []):
                n = self._pname(i["productId"])
                units_by_variant[n] = units_by_variant.get(n, 0) + i["qty"]
        exp = sum(float(x.get("amount") or 0) for x in self.db.get("expenses", []) if (d := _d(x.get("date"))) and start <= d <= end)
        hondos_sold = sum(s.get("qty", 0) for s in self.db.get("hondosSales", []) if (d := _d(s.get("date"))) and start <= d <= end)
        done_tasks = sum(1 for x in self.db.get("tasks", []) if x.get("done") and (d := _d(x.get("doneAt"))) and start <= d <= end)
        return {"start": start, "end": end, "cur": cur, "prev": prev, "top": sorted(units_by_variant.items(), key=lambda kv: -kv[1])[:3],
                "expenses": exp, "hondos_sold": hondos_sold, "done_tasks": done_tasks}


def now_in(tz) -> datetime:
    return datetime.now(tz)
