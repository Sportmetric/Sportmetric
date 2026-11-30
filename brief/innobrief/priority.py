"""Picks the "first priority today" line with the Claude API, from the brief text only.

Claude sees the finished brief (so it cannot invent numbers) and answers with one short Greek line.
If the API is unavailable, a simple rule picks it instead and the brief says the API did not answer.
"""
from __future__ import annotations

import os
import re

import httpx

MODEL = os.environ.get("BRIEF_CLAUDE_MODEL", "claude-haiku-5-5")

SYSTEM = (
    "Είσαι ο βοηθός του ιδιοκτήτη της Innometrics (smartglasses). Σου δίνω την πρωινή του ενημέρωση. "
    "Διάλεξε ΜΙΑ πρώτη προτεραιότητα για σήμερα, την πιο σημαντική για τα χρήματα ή τους πελάτες "
    "(π.χ. καθυστερημένη εργασία, απόθεμα που τελειώνει, πελάτης που χρωστάει ή περιμένει). "
    "Απάντησε με μία πρόταση στα ελληνικά, έως 20 λέξεις, σε πρώτο πρόσωπο ενικού, χωρίς εισαγωγή, χωρίς emoji. "
    "Χρησιμοποίησε μόνο στοιχεία που υπάρχουν στο κείμενο."
)


def _plain(text: str) -> str:
    return re.sub(r"<[^>]+>", "", text)


def pick(brief_text: str, timeout: float = 25) -> tuple[str | None, bool]:
    """Returns (line, ok). ok=False means the Claude API did not answer."""
    key = os.environ.get("ANTHROPIC_API_KEY")
    if not key:
        return None, False
    try:
        r = httpx.post(
            "https://api.anthropic.com/v1/messages",
            headers={"x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json"},
            json={"model": MODEL, "max_tokens": 120, "system": SYSTEM,
                  "messages": [{"role": "user", "content": _plain(brief_text)}]},
            timeout=timeout,
        )
        r.raise_for_status()
        text = "".join(b.get("text", "") for b in r.json().get("content", []) if b.get("type") == "text").strip()
        text = text.splitlines()[0].strip(" -•*") if text else ""
        return (text or None), bool(text)
    except Exception:  # noqa: BLE001
        return None, False


def fallback(calc) -> str | None:
    """Rule-based pick, used only when the API did not answer."""
    ag = calc.agenda()
    if ag["overdue"]:
        return f"Κλείσε την καθυστερημένη εργασία: {ag['overdue'][0]['text']}"
    for v in calc.stock()["variants"]:
        if v["order"]:
            return f"Παράγγειλε {v['order']} τεμ. W610 {v['name']} από το εργοστάσιο"
    late = [x for x in calc.money()["owed"] if x["late_days"]]
    if late:
        return f"Ζήτα την πληρωμή από {late[0]['who']}"
    w = calc.waiting()
    if w:
        return f"Ξαναγράψε στον/στην {w[0]['contact']} ({w[0]['days']} μέρες χωρίς απάντηση)"
    if ag["today"]:
        return ag["today"][0]["text"]
    return None
