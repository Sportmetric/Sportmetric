"""
Αποθήκευση δεδομένων του bot.

Ένα αρχείο JSON (DATA_DIR/db.json) με την ίδια ακριβώς μορφή `Database` που χρησιμοποιεί
το Innometrics Control Center (dashboard/src/data/types.ts), ώστε:
  - /export να βγάζει αρχείο που το dashboard φορτώνει με «Settings → Import backup»,
  - ένα «Export backup» από το dashboard να φορτώνεται στο bot.

Επιπλέον το bot κρατά δικές του συλλογές που το dashboard δεν γνωρίζει (BOT_KEYS):
απόθεμα στους συνεργάτες, υπενθυμίσεις, επαφές και το ημερολόγιο ενεργειών.

Κάθε αλλαγή περνά από `apply()`, που γράφει στο ημερολόγιο τι υπήρχε πριν και τι μετά,
ώστε το /undo να επαναφέρει ακριβώς την προηγούμενη κατάσταση.
"""
from __future__ import annotations

import copy
import json
import os
import secrets
import threading
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

TZ = ZoneInfo("Europe/Athens")

# Συλλογές του dashboard (ίδια σειρά με το CollectionKey στο types.ts).
DASHBOARD_KEYS = [
    "products", "stockMovements", "shipments", "orders", "expenses", "partners",
    "quotes", "campaigns", "content", "tasks", "skroutzStats",
]
# Συλλογές μόνο του bot.
BOT_KEYS = ["consignments", "reminders", "contacts"]

SEED_DIR = Path(__file__).parent / "seed"


def now() -> datetime:
    return datetime.now(TZ)


def today_iso() -> str:
    return now().date().isoformat()


def new_id(prefix: str) -> str:
    return f"{prefix}_{secrets.token_hex(4)}"


def _empty_db() -> dict:
    db: dict = {"version": 1}
    db["settings"] = json.loads((SEED_DIR / "settings.json").read_text("utf-8"))
    for k in DASHBOARD_KEYS + BOT_KEYS:
        db[k] = []
    db["products"] = json.loads((SEED_DIR / "products.json").read_text("utf-8"))
    db["log"] = []
    # ids που δημιούργησε το bot μετά τον τελευταίο συγχρονισμό με το dashboard
    db["unsynced"] = {}
    return db


class Store:
    def __init__(self, data_dir: str | os.PathLike):
        self.dir = Path(data_dir)
        self.dir.mkdir(parents=True, exist_ok=True)
        self.path = self.dir / "db.json"
        self.lock = threading.RLock()
        if self.path.exists():
            self.db = json.loads(self.path.read_text("utf-8"))
            base = _empty_db()
            for k, v in base.items():
                self.db.setdefault(k, v)
        else:
            self.db = _empty_db()
            self._save()

    # ---------- βασικά ----------
    def _save(self) -> None:
        tmp = self.path.with_suffix(".tmp")
        tmp.write_text(json.dumps(self.db, ensure_ascii=False, indent=1), "utf-8")
        os.replace(tmp, self.path)

    def get(self, key: str) -> list:
        return self.db[key]

    def find(self, key: str, item_id: str) -> dict | None:
        return next((x for x in self.db[key] if x.get("id") == item_id), None)

    @property
    def settings(self) -> dict:
        return self.db["settings"]

    # ---------- αλλαγές με ημερολόγιο ----------
    def apply(self, action: str, summary: str, changes: list[dict], source_text: str = "") -> dict:
        """
        changes: [{"collection": "expenses", "after": {...}}]           → νέο ή ενημέρωση
                 [{"collection": "tasks", "id": "...", "after": None}]   → διαγραφή
        Επιστρέφει την εγγραφή του ημερολογίου.
        """
        with self.lock:
            recorded = []
            for ch in changes:
                col = ch["collection"]
                after = ch.get("after")
                item_id = ch.get("id") or (after or {}).get("id")
                before = copy.deepcopy(self.find(col, item_id))
                self._put(col, item_id, after)
                recorded.append({"collection": col, "id": item_id, "before": before, "after": copy.deepcopy(after)})
                if col in DASHBOARD_KEYS and after is not None:
                    self.db["unsynced"].setdefault(col, [])
                    if item_id not in self.db["unsynced"][col]:
                        self.db["unsynced"][col].append(item_id)
            entry = {
                "id": new_id("log"),
                "at": now().isoformat(timespec="seconds"),
                "action": action,
                "summary": summary,
                "source": source_text,
                "changes": recorded,
                "undone": False,
            }
            self.db["log"].append(entry)
            self._save()
            return entry

    def _put(self, col: str, item_id: str, item: dict | None) -> None:
        lst = self.db[col]
        idx = next((i for i, x in enumerate(lst) if x.get("id") == item_id), None)
        if item is None:
            if idx is not None:
                lst.pop(idx)
        elif idx is None:
            lst.append(copy.deepcopy(item))
        else:
            lst[idx] = copy.deepcopy(item)

    def last_undoable(self) -> dict | None:
        return next((e for e in reversed(self.db["log"]) if not e["undone"] and e["action"] not in ("undo", "draft")), None)

    def undo_last(self) -> dict | None:
        with self.lock:
            entry = self.last_undoable()
            if not entry:
                return None
            for ch in reversed(entry["changes"]):
                if ch["collection"] == "__replace__":
                    for k, v in ch["before"].items():
                        self.db[k] = copy.deepcopy(v)
                else:
                    self._put(ch["collection"], ch["id"], ch["before"])
            entry["undone"] = True
            self.db["log"].append({
                "id": new_id("log"), "at": now().isoformat(timespec="seconds"), "action": "undo",
                "summary": f"Αναίρεση: {entry['summary']}", "source": "", "changes": [], "undone": False,
            })
            self._save()
            return entry

    def save_quietly(self) -> None:
        """Για αλλαγές που δεν χρειάζονται αναίρεση (π.χ. «η υπενθύμιση στάλθηκε»)."""
        with self.lock:
            self._save()

    # ---------- συγχρονισμός με το dashboard ----------
    def export_backup(self) -> dict:
        with self.lock:
            out = {"version": 1, "settings": self.db["settings"]}
            for k in DASHBOARD_KEYS:
                out[k] = copy.deepcopy(self.db[k])
            self.db["unsynced"] = {}
            self._save()
            return out

    def preview_import(self, data: dict) -> dict:
        """Ελέγχει ένα backup του dashboard και λέει τι θα γίνει, χωρίς να αλλάξει τίποτα."""
        if not isinstance(data, dict):
            raise ValueError("Το αρχείο δεν είναι αντικείμενο JSON.")
        found = [k for k in DASHBOARD_KEYS if k in data]
        if not found:
            raise ValueError("Δεν βρέθηκαν δεδομένα Innometrics σε αυτό το αρχείο.")
        for k in found:
            if not isinstance(data[k], list):
                raise ValueError(f'Το "{k}" πρέπει να είναι λίστα.')
        counts = {k: len(data[k]) for k in found}
        keep = {}
        for col, ids in self.db["unsynced"].items():
            if col not in data:
                continue
            incoming = {x.get("id") for x in data[col]}
            extra = [i for i in ids if i not in incoming and self.find(col, i)]
            if extra:
                keep[col] = extra
        return {"counts": counts, "keep": keep}

    def import_backup(self, data: dict) -> dict:
        """Αντικαθιστά τις συλλογές του dashboard με το αρχείο, κρατώντας ό,τι πρόσθεσε το bot
        μετά τον τελευταίο συγχρονισμό και δεν υπάρχει ακόμα στο αρχείο. Αναιρείται με /undo."""
        with self.lock:
            preview = self.preview_import(data)
            before = {k: copy.deepcopy(self.db[k]) for k in DASHBOARD_KEYS + ["settings", "unsynced"]}
            for k in preview["counts"]:
                merged = list(data[k])
                for i in preview["keep"].get(k, []):
                    merged.append(copy.deepcopy(self.find(k, i)))
                self.db[k] = merged
            if isinstance(data.get("settings"), dict):
                self.db["settings"] = {**self.db["settings"], **data["settings"]}
            self.db["unsynced"] = {k: v for k, v in preview["keep"].items()}
            kept = sum(len(v) for v in preview["keep"].values())
            self.db["log"].append({
                "id": new_id("log"), "at": now().isoformat(timespec="seconds"), "action": "import",
                "summary": f"Φόρτωση backup από το dashboard ({kept} εγγραφές του bot κρατήθηκαν)",
                "source": "", "undone": False,
                "changes": [{"collection": "__replace__", "id": None, "before": before, "after": None}],
            })
            self._save()
            return preview
