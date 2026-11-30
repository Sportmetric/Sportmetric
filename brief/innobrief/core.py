"""Builds a finished brief (text + buttons) and stores the user's preferences."""
from __future__ import annotations

import json
import os
from dataclasses import asdict
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

from . import data, priority, render
from .compute import SECTION_KEYS, Calc, Prefs

TZ = ZoneInfo(os.environ.get("BRIEF_TIMEZONE", "Europe/Athens"))

BUTTONS = [[
    {"text": "📦 Απόθεμα αναλυτικά", "callback_data": "brief:stock"},
    {"text": "✅ Εργασίες", "callback_data": "brief:tasks"},
    {"text": "💶 Οικονομικά", "callback_data": "brief:money"},
]]
SECTION_LABELS = {"sales": "📊 Χθες", "stock": "📦 Απόθεμα", "today": "✅ Σήμερα", "waiting": "⏳ Περιμένω απάντηση",
                  "upcoming": "📅 Έρχονται", "money": "💶 Χρήματα"}


# ---------------- preferences (survive restarts: a small JSON file) ----------------
def state_path() -> Path:
    return Path(os.environ.get("BRIEF_STATE_FILE", "brief_state.json"))


def load_state() -> dict:
    try:
        return json.loads(state_path().read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}


def save_state(st: dict) -> None:
    p = state_path()
    p.parent.mkdir(parents=True, exist_ok=True)
    tmp = p.with_suffix(".tmp")
    tmp.write_text(json.dumps(st, ensure_ascii=False, indent=2), encoding="utf-8")
    tmp.replace(p)  # atomic: a crash never leaves a half-written file


def prefs(st: dict | None = None) -> Prefs:
    st = load_state() if st is None else st
    raw = st.get("prefs", {})
    p = Prefs()
    for k in ("send_time", "hondos_min", "central_min", "lead_days", "cover_days", "waiting_days"):
        if k in raw:
            setattr(p, k, raw[k])
    p.sections = {k: bool(raw.get("sections", {}).get(k, True)) for k in SECTION_KEYS}
    return p


def save_prefs(p: Prefs) -> None:
    st = load_state()
    st["prefs"] = asdict(p)
    save_state(st)


# ---------------- building ----------------
def now() -> datetime:
    return datetime.now(TZ)


def label(dt: datetime) -> str:
    return f"{render.DAYS_FULL[dt.weekday()]} {dt.day}/{dt.month}"


def build(kind: str = "daily", at: datetime | None = None, source: str | None = None) -> dict:
    """kind: daily | weekly | stock | tasks | money. Returns {"text", "buttons"}."""
    at = at or now()
    p = prefs()
    loaded = data.load(source)
    warnings = list(loaded.failed)
    if not loaded.ok:
        return {"text": render.failed_only(warnings, label(at)), "buttons": None}
    age = data.age_hours(loaded)
    if age is not None and age > 36:
        warnings.append(f"πρόσφατη ενημέρωση (τα δεδομένα είναι {int(age // 24)} μέρες παλιά)")
    calc = Calc(loaded.db, at.date(), p)
    if kind == "stock":
        return {"text": render.detail_stock(calc), "buttons": None}
    if kind == "tasks":
        return {"text": render.detail_tasks(calc), "buttons": None}
    if kind == "money":
        return {"text": render.detail_money(calc), "buttons": None}

    draw = render.weekly if kind == "weekly" else render.daily
    draft = draw(calc, warnings, None, label(at))
    line, ok = priority.pick(draft)
    if not ok:
        warnings.append("Claude API (η προτεραιότητα βγήκε με απλό κανόνα)")
        line = priority.fallback(calc)
    return {"text": draw(calc, warnings, line, label(at)), "buttons": BUTTONS}
