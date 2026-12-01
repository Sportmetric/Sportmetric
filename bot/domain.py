"""
Επιχειρηματική λογική: απόθεμα ανά σημείο, μετατροπή μιας «πρόθεσης» σε αλλαγές δεδομένων,
και κείμενα περίληψης για την επιβεβαίωση.

Απόθεμα (ίδιος κανόνας με το dashboard, lib/calc.ts → stockLevels):
    συνολικό = αγορές + διορθώσεις − τεμάχια σε παραγγελίες (εκτός ακυρωμένων/επιστροφών)
Το bot προσθέτει το απόθεμα που βρίσκεται σε συνεργάτες (συλλογή `consignments`):
    στον συνεργάτη = μεταφορές προς αυτόν − πωλήσεις του − επιστροφές
    κεντρική αποθήκη = συνολικό − ό,τι βρίσκεται σε συνεργάτες
Έτσι το dashboard συνεχίζει να δείχνει σωστά το συνολικό απόθεμα της εταιρείας και το κέρδος,
γιατί η πώληση από συνεργάτη καταγράφεται κανονικά ως παραγγελία (κανάλι Retail).
"""
from __future__ import annotations

import html
import re
import unicodedata
from collections import defaultdict
from datetime import datetime

from store import Store, new_id, now, today_iso, TZ

EXPENSE_CATEGORIES = ["Merchandise", "Skroutz", "GS1", "Epsilon Net", "Marketing", "Shipping", "Packaging", "Events", "Other"]
EXPENSE_CATEGORY_EL = {
    "Merchandise": "Εμπόρευμα", "Skroutz": "Skroutz", "GS1": "GS1", "Epsilon Net": "Epsilon Net",
    "Marketing": "Marketing", "Shipping": "Μεταφορικά", "Packaging": "Συσκευασία", "Events": "Events", "Other": "Λοιπά",
}
# Ελληνικές ονομασίες που χρησιμοποιείς για τις παραλλαγές (βοηθούν το Claude να καταλάβει).
PRODUCT_ALIASES = {
    "w610-black": "Sunglass, ηλίου, μαύρα, γυαλιά ηλίου",
    "w610-clear": "Clear anti-blue, διάφανα, anti-blue, μπλε φίλτρο, οθόνης",
    "w610-photochromic": "Photochromic, φωτοχρωμικά, φωτοχρωμικό",
}
WEEKDAYS_EL = ["Δευτέρα", "Τρίτη", "Τετάρτη", "Πέμπτη", "Παρασκευή", "Σάββατο", "Κυριακή"]


def eur(x: float | None) -> str:
    if x is None:
        return "—"
    s = f"{x:,.2f}".replace(",", "X").replace(".", ",").replace("X", ".")
    return f"{s} €"


def date_el(iso: str) -> str:
    d = datetime.fromisoformat(iso)
    return f"{WEEKDAYS_EL[d.weekday()]} {d.day}/{d.month}/{d.year}"


def datetime_el(iso: str) -> str:
    d = datetime.fromisoformat(iso)
    return f"{WEEKDAYS_EL[d.weekday()]} {d.day}/{d.month} στις {d:%H:%M}"


def product_name(store: Store, pid: str) -> str:
    p = store.find("products", pid)
    if not p:
        return pid
    return f"{p['model']}{' · ' + p['variant'] if p.get('variant') else ''}"


def partner_name(store: Store, pid: str | None) -> str:
    p = store.find("partners", pid) if pid else None
    return p["name"] if p else (pid or "—")


h = html.escape


# ---------------- απόθεμα ----------------
def stock_total(store: Store) -> dict[str, int]:
    out: dict[str, int] = defaultdict(int)
    for m in store.get("stockMovements"):
        out[m["productId"]] += int(m["qty"])
    for o in store.get("orders"):
        if o.get("status") in ("Cancelled", "Returned"):
            continue
        for i in o.get("items", []):
            out[i["productId"]] -= int(i["qty"])
    return out


def stock_at_partners(store: Store) -> dict[str, dict[str, int]]:
    """{partnerId: {productId: qty}}"""
    out: dict[str, dict[str, int]] = defaultdict(lambda: defaultdict(int))
    for c in store.get("consignments"):
        out[c["partnerId"]][c["productId"]] += int(c["qty"])
    return out


def stock_central(store: Store) -> dict[str, int]:
    total = stock_total(store)
    central = dict(total)
    for per in stock_at_partners(store).values():
        for pid, q in per.items():
            central[pid] = central.get(pid, 0) - q
    return central


def stock_report(store: Store, only_nonzero: bool = True) -> str:
    central = stock_central(store)
    at = stock_at_partners(store)
    lines = ["📦 <b>Κεντρική αποθήκη</b>"]
    for p in store.get("products"):
        q = central.get(p["id"], 0)
        if q or not only_nonzero:
            lines.append(f"• {product_name(store, p['id'])}: <b>{q}</b>")
    if len(lines) == 1:
        lines.append("• (άδεια)")
    for partner_id, per in at.items():
        items = [(pid, q) for pid, q in per.items() if q]
        if not items:
            continue
        lines.append(f"\n🏬 <b>{h(partner_name(store, partner_id))}</b>")
        lines += [f"• {product_name(store, pid)}: <b>{q}</b>" for pid, q in items]
    return "\n".join(lines)


def next_order_number(store: Store) -> str:
    nums = [int(m.group(1)) for o in store.get("orders") if (m := re.search(r"(\d+)$", o.get("number", "")))]
    return f"IM-{(max(nums) + 1) if nums else 1001}"


def _fold(x: str) -> str:
    """Πεζά χωρίς τόνους, για σύγκριση ονομάτων."""
    return "".join(c for c in unicodedata.normalize("NFD", x.lower().strip()) if unicodedata.category(c) != "Mn")


def find_contact(store: Store, name: str | None) -> dict | None:
    if not name:
        return None
    f = _fold(name)
    return next((c for c in store.get("contacts") if _fold(c["name"]) == f), None)


# ---------------- πρόθεση → πρόταση ----------------
class Proposal:
    """Μια ενέργεια έτοιμη για έγκριση: περίληψη + αλλαγές που θα γραφτούν αν πατηθεί ✅."""

    def __init__(self, action: str, text: str, changes: list[dict], warnings: list[str] | None = None, extra: dict | None = None):
        self.action = action
        self.text = text
        self.changes = changes
        self.warnings = warnings or []
        self.extra = extra or {}


class NeedsInfo(Exception):
    """Λείπει κάτι για να γίνει πρόταση· το μήνυμα είναι ερώτηση προς τον χρήστη."""


def _lines(store: Store, intent) -> list:
    lines = [l for l in (intent.lines or []) if l.qty and l.qty > 0]
    if not lines:
        raise NeedsInfo("Ποιο προϊόν και πόσα τεμάχια;")
    for l in lines:
        if not store.find("products", l.product_id):
            raise NeedsInfo(f"Δεν βρήκα το προϊόν «{l.product_id}». Ποια παραλλαγή εννοείς (ηλίου, anti-blue ή φωτοχρωμικά);")
    return lines


def _partner(store: Store, intent, changes: list[dict]) -> dict:
    if intent.partner_id and (p := store.find("partners", intent.partner_id)):
        return p
    if intent.new_partner_name:
        p = {
            "id": new_id("prt"), "name": intent.new_partner_name.strip(), "type": "Store", "stage": "Active",
            "city": "", "contactName": "", "email": "", "phone": "", "nextFollowUp": None,
            "nextAction": "", "notes": "", "activities": [],
        }
        changes.append({"collection": "partners", "after": p})
        return p
    raise NeedsInfo("Σε ποιον συνεργάτη;")


def _date(intent) -> str:
    d = (intent.date or "").strip()
    try:
        return datetime.fromisoformat(d).date().isoformat() if d else today_iso()
    except ValueError:
        return today_iso()


def build_proposal(store: Store, intent) -> Proposal:
    a = intent.action
    changes: list[dict] = []
    warnings: list[str] = []

    if a == "stock_transfer":
        partner = _partner(store, intent, changes)
        date = _date(intent)
        central = stock_central(store)
        rows = []
        for l in _lines(store, intent):
            changes.append({"collection": "consignments", "after": {
                "id": new_id("cns"), "date": date, "partnerId": partner["id"], "productId": l.product_id,
                "qty": l.qty, "kind": "transfer"}})
            rows.append(f"• {l.qty} × {product_name(store, l.product_id)}")
            if central.get(l.product_id, 0) < l.qty:
                warnings.append(f"Η κεντρική αποθήκη έχει μόνο {central.get(l.product_id, 0)} {product_name(store, l.product_id)}.")
        new_tag = " (νέος συνεργάτης)" if any(c["collection"] == "partners" for c in changes) else ""
        text = (f"🚚 <b>Μεταφορά σε συνεργάτη</b>\nΠρος: <b>{h(partner['name'])}</b>{new_tag}\nΗμερομηνία: {date_el(date)}\n"
                + "\n".join(rows) + "\n\nΚεντρική αποθήκη ➖, απόθεμα συνεργάτη ➕")
        return Proposal(a, text, changes, warnings)

    if a in ("partner_sale", "partner_return"):
        partner = _partner(store, intent, changes)
        date = _date(intent)
        at = stock_at_partners(store).get(partner["id"], {})
        rows, items = [], []
        for l in _lines(store, intent):
            have = at.get(l.product_id, 0)
            if have < l.qty:
                rest = l.qty - max(have, 0)
                warnings.append(f"Ο {partner['name']} έχει καταγεγραμμένα {max(have, 0)} {product_name(store, l.product_id)}· "
                                f"τα υπόλοιπα {rest} θα αφαιρεθούν από την κεντρική αποθήκη.")
            if a == "partner_return":
                changes.append({"collection": "consignments", "after": {
                    "id": new_id("cns"), "date": date, "partnerId": partner["id"], "productId": l.product_id,
                    "qty": -l.qty, "kind": "return"}})
                rows.append(f"• {l.qty} × {product_name(store, l.product_id)}")
                continue
            prod = store.find("products", l.product_id)
            price = l.unit_price if l.unit_price else prod.get("wholesalePrice")
            if price is None:
                raise NeedsInfo(f"Σε τι τιμή (με ΦΠΑ) τα πούλησε ο {partner['name']};")
            items.append({"productId": l.product_id, "qty": l.qty, "unitPrice": float(price)})
            rows.append(f"• {l.qty} × {product_name(store, l.product_id)} à {eur(price)}")
        if a == "partner_return":
            text = (f"↩️ <b>Επιστροφή από συνεργάτη</b>\nΑπό: <b>{h(partner['name'])}</b>\nΗμερομηνία: {date_el(date)}\n"
                    + "\n".join(rows) + "\n\nΑπόθεμα συνεργάτη ➖, κεντρική αποθήκη ➕")
            return Proposal(a, text, changes, warnings)
        order = {
            "id": new_id("ord"), "number": next_order_number(store), "date": date, "channel": "Retail",
            "customer": partner["name"], "status": "Delivered", "items": items, "shippingCost": 0,
            "costOverride": None, "partnerId": partner["id"], "notes": "Πώληση από απόθεμα συνεργάτη (Telegram bot)",
        }
        changes.append({"collection": "orders", "after": order})
        for it in items:
            from_partner = min(it["qty"], max(at.get(it["productId"], 0), 0))
            if from_partner:
                changes.append({"collection": "consignments", "after": {
                    "id": new_id("cns"), "date": date, "partnerId": partner["id"], "productId": it["productId"],
                    "qty": -from_partner, "kind": "sale", "orderId": order["id"]}})
        total = sum(i["qty"] * i["unitPrice"] for i in items)
        text = (f"🛒 <b>Πώληση συνεργάτη</b>\nΚανάλι: <b>{h(partner['name'])}</b> (Retail)\nΗμερομηνία: {date_el(date)}\n"
                + "\n".join(rows) + f"\nΣύνολο: <b>{eur(total)}</b> (με ΦΠΑ)\nΠαραγγελία: {order['number']}"
                + "\n\nΑπόθεμα συνεργάτη ➖")
        return Proposal(a, text, changes, warnings)

    if a == "stock_receive":
        date = _date(intent)
        rows = []
        open_ships = [sh for sh in store.get("shipments") if sh.get("status") != "Arrived"]
        wanted = {(l.product_id, l.qty) for l in (intent.lines or []) if l.qty and l.qty > 0}
        # Αν η παραλαβή είναι ακριβώς μια ανοιχτή αποστολή του Control Center (ή δεν είπες προϊόντα και υπάρχει
        # μόνο μία ανοιχτή), την κλείνουμε όπως το «Mark arrived» του dashboard: ίδιο κόστος, μεταφορικά μοιρασμένα.
        ship = next((sh for sh in open_ships if {(i["productId"], i["qty"]) for i in sh["items"]} == wanted), None)
        if ship is None and not wanted and len(open_ships) == 1:
            ship = open_ships[0]
        if ship:
            units = sum(i["qty"] for i in ship["items"]) or 1
            freight = (ship.get("freightCost") or 0) / units
            for i in ship["items"]:
                mv = {"id": new_id("stk"), "date": date, "productId": i["productId"], "qty": i["qty"], "type": "purchase",
                      "note": f"Shipment {ship.get('reference', '')}"}
                if i.get("unitCost") is not None:
                    mv["unitCost"] = round(i["unitCost"] + freight, 2)
                changes.append({"collection": "stockMovements", "after": mv})
                rows.append(f"• {i['qty']} × {product_name(store, i['productId'])}"
                            + (f" (κόστος {eur(mv['unitCost'])}/τεμ. με μεταφορικά)" if "unitCost" in mv else ""))
            changes.append({"collection": "shipments", "after": {**ship, "status": "Arrived"}})
            text = (f"📥 <b>Παραλαβή αποστολής</b>\nΑπό: {h(ship.get('supplier') or '—')} · {h(ship.get('reference') or '')}\n"
                    f"Ημερομηνία: {date_el(date)}\n" + "\n".join(rows)
                    + "\n\nΚεντρική αποθήκη ➕ · η αποστολή κλείνει ως «Arrived»")
            return Proposal(a, text, changes, warnings)
        for l in _lines(store, intent):
            prod = store.find("products", l.product_id)
            cost = l.unit_price if l.unit_price else prod.get("cost")
            mv = {"id": new_id("stk"), "date": date, "productId": l.product_id, "qty": l.qty, "type": "purchase",
                  "note": (intent.description or "Παραλαβή από εργοστάσιο (Telegram bot)")}
            if cost is not None:
                mv["unitCost"] = float(cost)
            changes.append({"collection": "stockMovements", "after": mv})
            rows.append(f"• {l.qty} × {product_name(store, l.product_id)}" + (f" (κόστος {eur(cost)}/τεμ.)" if cost is not None else ""))
        lp = {pid for pid, _ in wanted}
        for sh in open_ships:
            if lp & {i["productId"] for i in sh["items"]}:
                what = ", ".join(f"{i['qty']} {product_name(store, i['productId'])}" for i in sh["items"])
                warnings.append(f"Υπάρχει ανοιχτή αποστολή {sh.get('reference', '')} ({what}). Αν είναι μέρος της, "
                                "κλείσ' τη στο Control Center χωρίς «Mark arrived», για να μη μετρηθεί δύο φορές.")
        text = f"📥 <b>Παραλαβή εμπορεύματος</b>\nΗμερομηνία: {date_el(date)}\n" + "\n".join(rows) + "\n\nΚεντρική αποθήκη ➕"
        return Proposal(a, text, changes, warnings)

    if a == "stock_adjust":
        date = _date(intent)
        rows = []
        for l in intent.lines or []:
            if not l.qty or not store.find("products", l.product_id):
                raise NeedsInfo("Ποιο προϊόν και πόσα τεμάχια (+ ή −);")
            changes.append({"collection": "stockMovements", "after": {
                "id": new_id("stk"), "date": date, "productId": l.product_id, "qty": l.qty, "type": "adjustment",
                "note": intent.description or "Διόρθωση (Telegram bot)"}})
            rows.append(f"• {l.qty:+d} × {product_name(store, l.product_id)}")
        if not rows:
            raise NeedsInfo("Ποιο προϊόν και πόσα τεμάχια (+ ή −);")
        text = f"🔧 <b>Διόρθωση αποθέματος</b>\nΗμερομηνία: {date_el(date)}\nΑιτία: {h(intent.description or '—')}\n" + "\n".join(rows)
        return Proposal(a, text, changes, warnings)

    if a == "expense":
        if not intent.amount or intent.amount <= 0:
            raise NeedsInfo("Πόσο ήταν το ποσό;")
        cat = intent.category if intent.category in EXPENSE_CATEGORIES else "Other"
        exp = {"id": new_id("exp"), "date": _date(intent), "category": cat,
               "description": (intent.description or "").strip() or "Έξοδο",
               "supplier": (intent.supplier or "").strip(), "amount": round(float(intent.amount), 2)}
        changes.append({"collection": "expenses", "after": exp})
        text = (f"💶 <b>Νέο έξοδο</b>\nΠοσό: <b>{eur(exp['amount'])}</b>\nΚατηγορία: {EXPENSE_CATEGORY_EL[cat]}\n"
                f"Περιγραφή: {h(exp['description'])}\nΠρομηθευτής: {h(exp['supplier'] or '—')}\nΗμερομηνία: {date_el(exp['date'])}")
        return Proposal(a, text, changes, warnings)

    if a == "reminder":
        if not intent.remind_at:
            raise NeedsInfo("Πότε να σου το θυμίσω;")
        try:
            at = datetime.fromisoformat(intent.remind_at)
        except ValueError:
            raise NeedsInfo("Δεν κατάλαβα την ώρα. Πότε ακριβώς να σου το θυμίσω;")
        at = at.replace(tzinfo=TZ) if at.tzinfo is None else at.astimezone(TZ)
        if at <= now():
            raise NeedsInfo(f"Η ώρα {datetime_el(at.isoformat())} έχει ήδη περάσει. Πότε να σου το θυμίσω;")
        rem = {"id": new_id("rem"), "at": at.isoformat(timespec="minutes"), "text": (intent.reminder_text or "").strip(),
               "sent": False, "createdAt": now().isoformat(timespec="seconds")}
        if not rem["text"]:
            raise NeedsInfo("Τι να σου θυμίσω;")
        changes.append({"collection": "reminders", "after": rem})
        text = f"⏰ <b>Υπενθύμιση</b>\nΠότε: <b>{datetime_el(rem['at'])}</b>\nΤι: {h(rem['text'])}"
        return Proposal(a, text, changes, warnings)

    if a == "contact_update":
        name = (intent.contact_name or "").strip()
        if not name:
            raise NeedsInfo("Για ποια επαφή;")
        c = find_contact(store, name)
        new = dict(c) if c else {"id": new_id("cnt"), "name": name, "lang": None, "phone": "", "note": ""}
        if intent.language:
            new["lang"] = intent.language
        if intent.phone:
            new["phone"] = re.sub(r"[^\d+]", "", intent.phone)
        if intent.note_text:
            new["note"] = intent.note_text
        changes.append({"collection": "contacts", "after": new})
        lang = {"el": "ελληνικά", "en": "αγγλικά"}.get(new.get("lang") or "", "—")
        text = (f"👤 <b>{'Ενημέρωση' if c else 'Νέα'} επαφή</b>\nΌνομα: <b>{h(new['name'])}</b>\nΓλώσσα: {lang}\n"
                f"Τηλέφωνο: {h(new.get('phone') or '—')}" + (f"\nΣημείωση: {h(new['note'])}" if new.get("note") else ""))
        return Proposal(a, text, changes, warnings)

    if a == "partner_note":
        if not (intent.note_text or "").strip():
            raise NeedsInfo("Τι να σημειώσω;")
        partner = _partner(store, intent, changes)
        updated = next((c["after"] for c in changes if c["collection"] == "partners"), None) or dict(partner)
        updated["activities"] = list(updated.get("activities", [])) + [
            {"id": new_id("act"), "date": _date(intent), "kind": "note", "text": intent.note_text.strip()}]
        changes[:] = [c for c in changes if c["collection"] != "partners"]
        changes.append({"collection": "partners", "after": updated})
        text = (f"📝 <b>Σημείωση συνεργάτη</b>\nΣυνεργάτης: <b>{h(updated['name'])}</b>"
                f"{' (νέος)' if not store.find('partners', updated['id']) else ''}\n«{h(intent.note_text.strip())}»")
        return Proposal(a, text, changes, warnings)

    if a == "task_add":
        title = (intent.task_title or "").strip()
        if not title:
            raise NeedsInfo("Ποια είναι η εργασία;")
        due = None
        if intent.task_due:
            try:
                due = datetime.fromisoformat(intent.task_due).date().isoformat()
            except ValueError:
                due = None
        task = {"id": new_id("tsk"), "title": title, "priority": intent.task_priority or "Medium", "due": due,
                "done": False, "createdAt": now().isoformat(timespec="seconds")}
        if intent.partner_id and store.find("partners", intent.partner_id):
            task["partnerId"] = intent.partner_id
        changes.append({"collection": "tasks", "after": task})
        prio = {"High": "🔴 Υψηλή", "Medium": "🟡 Μεσαία", "Low": "🟢 Χαμηλή"}[task["priority"]]
        text = (f"✅ <b>Νέα εργασία</b>\n{h(title)}\nΠροτεραιότητα: {prio}\nΠροθεσμία: {date_el(due) if due else '—'}"
                + (f"\nΣυνεργάτης: {h(partner_name(store, task['partnerId']))}" if task.get("partnerId") else ""))
        return Proposal(a, text, changes, warnings)

    raise NeedsInfo("Δεν κατάλαβα τι να κάνω. Μπορείς να το πεις αλλιώς;")


def open_tasks(store: Store) -> list[dict]:
    order = {"High": 0, "Medium": 1, "Low": 2}
    return sorted((t for t in store.get("tasks") if not t.get("done")),
                  key=lambda t: (t.get("due") or "9999", order.get(t.get("priority"), 1)))


# ---------------- στοιχεία για ερωτήσεις ----------------
def snapshot_for_questions(store: Store) -> str:
    """Σύνοψη δεδομένων που δίνεται στο Claude για να απαντήσει σε ερωτήσεις."""
    central = stock_central(store)
    at = stock_at_partners(store)
    out = [f"Σήμερα: {date_el(today_iso())}", "", "ΑΠΟΘΕΜΑ κεντρικής αποθήκης:"]
    out += [f"- {product_name(store, p['id'])} (EAN {p.get('ean') or '—'}): {central.get(p['id'], 0)}" for p in store.get("products")]
    out.append("\nΑΠΟΘΕΜΑ σε συνεργάτες:")
    for pid, per in at.items():
        out.append(f"- {partner_name(store, pid)}: " + ", ".join(f"{product_name(store, k)}={v}" for k, v in per.items() if v))
    out.append("\nΠΩΛΗΣΕΙΣ ανά συνεργάτη (από παραγγελίες):")
    sold: dict = defaultdict(lambda: defaultdict(int))
    for o in store.get("orders"):
        if o.get("partnerId") and o.get("status") not in ("Cancelled", "Returned"):
            for i in o["items"]:
                sold[o["partnerId"]][i["productId"]] += i["qty"]
    for pid, per in sold.items():
        out.append(f"- {partner_name(store, pid)}: " + ", ".join(f"{product_name(store, k)}={v}" for k, v in per.items()))
    out.append("\nΕΞΟΔΑ (ημερομηνία | κατηγορία | περιγραφή | προμηθευτής | ποσό με ΦΠΑ):")
    for e in sorted(store.get("expenses"), key=lambda x: x["date"]):
        out.append(f"- {e['date']} | {e['category']} | {e.get('description', '')} | {e.get('supplier', '')} | {e['amount']}")
    by_month: dict = defaultdict(float)
    for e in store.get("expenses"):
        by_month[e["date"][:7]] += e["amount"]
    out.append("\nΣΥΝΟΛΟ ΕΞΟΔΩΝ ανά μήνα: " + ", ".join(f"{m}={v:.2f}" for m, v in sorted(by_month.items())))
    rev: dict = defaultdict(float)
    for o in store.get("orders"):
        if o.get("status") not in ("Cancelled", "Returned"):
            rev[o["date"][:7]] += sum(i["qty"] * i["unitPrice"] for i in o["items"])
    out.append("ΕΣΟΔΑ (παραγγελίες, με ΦΠΑ) ανά μήνα: " + ", ".join(f"{m}={v:.2f}" for m, v in sorted(rev.items())))
    out.append("\nΣΥΝΕΡΓΑΤΕΣ — σημειώσεις και ιστορικό (ημερομηνία | είδος | κείμενο):")
    for p in store.get("partners"):
        out.append(f"* {p['name']} ({p.get('stage', '')}, {p.get('city', '')}), επαφή {p.get('contactName') or '—'}, "
                   f"επόμενη ενέργεια: {p.get('nextAction') or '—'} {p.get('nextFollowUp') or ''}")
        if p.get("notes"):
            out.append(f"  γενικές σημειώσεις: {p['notes']}")
        for act in p.get("activities", [])[-15:]:
            out.append(f"  - {act.get('date')} | {act.get('kind')} | {act.get('text')}")
    out.append("\nΑΝΟΙΧΤΕΣ ΕΡΓΑΣΙΕΣ:")
    out += [f"- {t['title']} (προθεσμία {t.get('due') or '—'}, {t.get('priority')})" for t in open_tasks(store)]
    out.append("\nΕΠΑΦΕΣ: " + ", ".join(f"{c['name']} ({c.get('lang') or '?'})" for c in store.get("contacts")))
    pending = [r for r in store.get("reminders") if not r.get("sent")]
    out.append("\nΕΚΚΡΕΜΕΙΣ ΥΠΕΝΘΥΜΙΣΕΙΣ:")
    out += [f"- {r['at']}: {r['text']}" for r in sorted(pending, key=lambda r: r["at"])]
    return "\n".join(out)
