"""Loading the data the brief reads.

The main source is one JSON file in the Control Center "Database" shape (the same file that
Settings -> Export backup produces, and the copy the voice bot keeps). The voice bot adds a few
extra lists to the same file; every one of them is optional (see DATA.md):

  hondosTransfers  units moved from the central warehouse to Hondos' shelves
  hondosSales      units Hondos reports as sold to customers (sell-through)
  reminders        {id, text, at (ISO datetime), done}
  followups        {id, contact, about, sentAt (ISO date), repliedAt|null}
  events           {id, date, kind: payment|delivery|meeting|other, text, amount?}
  invoices         {id, partner, number, date, dueDate, amount, paid}

Every source is loaded separately. A source that fails is reported by name in
`Loaded.failed`, so the brief can say what is missing instead of showing wrong numbers.
"""
from __future__ import annotations

import json
import os
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import httpx

EXTRA_KEYS = ("hondosTransfers", "hondosSales", "reminders", "followups", "events", "invoices")
CORE_KEYS = ("settings", "products", "stockMovements", "shipments", "orders", "expenses", "partners", "quotes", "tasks")


@dataclass
class Loaded:
    db: dict[str, Any] = field(default_factory=dict)
    failed: list[str] = field(default_factory=list)  # human-readable source names (Greek)
    updated_at: float | None = None  # when the data file was last written (epoch seconds)

    @property
    def ok(self) -> bool:
        return bool(self.db.get("products"))


def _read_json(path_or_url: str) -> tuple[dict, float | None]:
    if path_or_url.startswith(("http://", "https://")):
        r = httpx.get(path_or_url, timeout=20, follow_redirects=True)
        r.raise_for_status()
        return r.json(), None
    p = Path(path_or_url)
    return json.loads(p.read_text(encoding="utf-8")), p.stat().st_mtime


def load(source: str | None = None) -> Loaded:
    """Reads BRIEF_DATA_FILE (a path or an https URL) and validates the parts the brief needs."""
    out = Loaded()
    source = source or os.environ.get("BRIEF_DATA_FILE", "")
    if not source:
        out.failed.append("αρχείο δεδομένων (δεν έχει οριστεί BRIEF_DATA_FILE)")
        return out
    try:
        raw, mtime = _read_json(source)
    except Exception as e:  # noqa: BLE001 - any failure means "this source did not answer"
        out.failed.append(f"αρχείο δεδομένων ({type(e).__name__})")
        return out
    # Accept both the backup shape {"products": [...]} and the artifact shape {"products": {"value": [...]}}.
    db = {k: (v["value"] if isinstance(v, dict) and set(v) == {"value"} else v) for k, v in raw.items()}
    out.updated_at = db.get("updatedAt") and _parse_ts(db["updatedAt"]) or mtime
    for k in CORE_KEYS:
        v = db.get(k)
        if k == "settings":
            if not isinstance(v, dict):
                out.failed.append("ρυθμίσεις Control Center")
                v = {}
        elif v is None:
            v = []
        elif not isinstance(v, list):
            out.failed.append(_NAMES.get(k, k))
            v = []
        db[k] = v
    for k in EXTRA_KEYS:
        v = db.get(k, [])
        if not isinstance(v, list):
            out.failed.append(_NAMES.get(k, k))
            v = []
        db[k] = v
    if not db["products"]:
        out.failed.append("κατάλογος προϊόντων")
    out.db = db
    return out


def _parse_ts(s: str) -> float | None:
    from datetime import datetime

    try:
        return datetime.fromisoformat(str(s).replace("Z", "+00:00")).timestamp()
    except ValueError:
        return None


def age_hours(loaded: Loaded) -> float | None:
    return None if loaded.updated_at is None else (time.time() - loaded.updated_at) / 3600


_NAMES = {
    "products": "προϊόντα",
    "stockMovements": "κινήσεις αποθήκης",
    "shipments": "αποστολές εργοστασίου",
    "orders": "παραγγελίες",
    "expenses": "έξοδα",
    "partners": "συνεργάτες",
    "quotes": "προσφορές",
    "tasks": "εργασίες",
    "hondosTransfers": "μεταφορές στον Χοντό",
    "hondosSales": "πωλήσεις Χοντού",
    "reminders": "υπενθυμίσεις",
    "followups": "follow-ups",
    "events": "προθεσμίες",
    "invoices": "τιμολόγια",
}
