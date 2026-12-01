"""
Τεχνητή νοημοσύνη:
  - transcribe(): φωνητικό → κείμενο (OpenAI speech-to-text, καλό στα ελληνικά)
  - understand(): κείμενο ή φωτογραφία απόδειξης → δομημένη «πρόθεση» (Claude, structured outputs)
  - answer(): ερώτηση → απάντηση από τα δεδομένα (Claude)
"""
from __future__ import annotations

import base64
import os
from typing import Literal, Optional

import anthropic
from openai import AsyncOpenAI
from pydantic import BaseModel, Field

import domain
from store import Store, now

CLAUDE_MODEL = os.environ.get("CLAUDE_MODEL", "claude-opus-5-5")
STT_MODEL = os.environ.get("STT_MODEL", "gpt-4o-transcribe")
# Μοντέλα που δέχονται την αυτόματη εφεδρεία του server όταν ένα αίτημα απορρίπτεται.
_FALLBACK_MODELS = {"claude-opus-5-5", "claude-opus-5", "claude-sonnet-5-5", "claude-fable-5-1", "claude-fable-5-2"}

_claude = anthropic.AsyncAnthropic()  # διαβάζει το ANTHROPIC_API_KEY
_openai: AsyncOpenAI | None = None


def _stt() -> AsyncOpenAI:
    global _openai
    if _openai is None:
        _openai = AsyncOpenAI()  # διαβάζει το OPENAI_API_KEY
    return _openai


# ---------------- speech-to-text ----------------
async def transcribe(audio: bytes, filename: str = "voice.ogg") -> str:
    res = await _stt().audio.transcriptions.create(
        model=STT_MODEL,
        file=(filename, audio),
        language="el",
        prompt="Innometrics, Χοντός, Hondos Center, φωτοχρωμικά, ηλίου, anti-blue, W610, Skroutz, τυπογράφος.",
    )
    return (res.text or "").strip()


# ---------------- κατανόηση ----------------
Action = Literal[
    "stock_transfer", "partner_sale", "partner_return", "stock_receive", "stock_adjust",
    "expense", "reminder", "draft_message", "contact_update", "partner_note", "task_add",
    "question", "clarify", "unknown",
]


class Line(BaseModel):
    product_id: str = Field(description="id προϊόντος από τον κατάλογο")
    qty: int = Field(description="τεμάχια· σε stock_adjust αρνητικό για μείωση")
    unit_price: Optional[float] = Field(description="τιμή μονάδας με ΦΠΑ για πώληση ή κόστος μονάδας για παραλαβή, μόνο αν ειπώθηκε ρητά")


class Intent(BaseModel):
    action: Action
    clarify_question: Optional[str] = Field(description="μόνο για action=clarify: σύντομη ερώτηση στα ελληνικά")
    lines: list[Line]
    partner_id: Optional[str] = Field(description="id υπάρχοντος συνεργάτη")
    new_partner_name: Optional[str] = Field(description="όνομα αν ο συνεργάτης δεν υπάρχει στη λίστα")
    date: Optional[str] = Field(description="YYYY-MM-DD αν ειπώθηκε ημερομηνία, αλλιώς null")
    amount: Optional[float] = Field(description="ποσό εξόδου σε € με ΦΠΑ")
    category: Optional[str] = Field(description="κατηγορία εξόδου, μία από τη λίστα")
    description: Optional[str] = Field(description="σύντομη περιγραφή στα ελληνικά")
    supplier: Optional[str]
    remind_at: Optional[str] = Field(description="YYYY-MM-DDTHH:MM, ώρα Ελλάδας")
    reminder_text: Optional[str] = Field(description="τι να θυμίσει, σε δεύτερο πρόσωπο, π.χ. «Πάρε τηλέφωνο τον David αν δεν σε πήρε»")
    question: Optional[str] = Field(description="για action=question: η ερώτηση όπως ειπώθηκε")
    contact_name: Optional[str] = Field(description="για draft_message/contact_update: σε ποιον, όπως στη λίστα επαφών αν υπάρχει")
    language: Optional[Literal["el", "en"]] = Field(description="γλώσσα της επαφής")
    phone: Optional[str] = Field(description="για contact_update: τηλέφωνο αν ειπώθηκε")
    message_text: Optional[str] = Field(description="για draft_message: το έτοιμο μήνυμα")
    note_text: Optional[str] = Field(description="για partner_note: η σημείωση, σύντομα και καθαρά")
    task_title: Optional[str] = Field(description="για task_add: η εργασία ως σύντομη εντολή, π.χ. «Στείλε logo στον Ahmed»")
    task_due: Optional[str] = Field(description="YYYY-MM-DD αν ειπώθηκε προθεσμία")
    task_priority: Optional[Literal["High", "Medium", "Low"]]


def _catalog(store: Store) -> str:
    rows = []
    for p in store.get("products"):
        alias = domain.PRODUCT_ALIASES.get(p["id"], "")
        rows.append(f"- {p['id']}: {domain.product_name(store, p['id'])} | EAN {p.get('ean') or '—'}"
                    f" | χονδρική {p['wholesalePrice'] if p.get('wholesalePrice') is not None else '—'} €{' | λέγεται και: ' + alias if alias else ''}")
    return "\n".join(rows)


def _partners(store: Store) -> str:
    rows = []
    for p in store.get("partners"):
        row = f"- {p['id']}: {p['name']} ({p.get('type', '')}, {p.get('city', '')}) επαφή: {p.get('contactName') or '—'}"
        notes = [a["text"] for a in p.get("activities", []) if a.get("kind") == "note"][-5:]
        if notes:
            row += " | σημειώσεις: " + " / ".join(notes)
        rows.append(row)
    return "\n".join(rows) or "(κανένας)"


def _contacts(store: Store) -> str:
    return "\n".join(f"- {c['name']}: γλώσσα {c.get('lang') or '?'}{', ' + c['note'] if c.get('note') else ''}"
                      for c in store.get("contacts")) or "(καμία)"


SYSTEM = """Είσαι ο βοηθός του ιδιοκτήτη της Innometrics (INNOWARE ΜΟΝΟΠΡΟΣΩΠΗ ΙΚΕ), που πουλά smartglasses.
Σου μιλάει στα ελληνικά, συνήθως με φωνητικά που έχουν μετατραπεί σε κείμενο (μπορεί να έχουν λάθη μεταγραφής).
Η δουλειά σου είναι να καταλάβεις τι θέλει και να το γράψεις ως δομημένη πρόθεση. Δεν εκτελείς τίποτα: ο χρήστης θα δει
την περίληψη και θα εγκρίνει.

Ενέργειες:
- stock_transfer: πήγε/έδωσε εμπόρευμα σε συνεργάτη (π.χ. «Πήγα 5 φωτοχρωμικά στον Χοντό»).
- partner_sale: ο συνεργάτης πούλησε από το απόθεμα που του έχουμε δώσει (π.χ. «Ο Χοντός πούλησε 3 ηλίου»).
- partner_return: ο συνεργάτης μάς επέστρεψε εμπόρευμα.
- stock_receive: παραλαβή εμπορεύματος στην κεντρική αποθήκη (π.χ. «Ήρθαν 30 φωτοχρωμικά από το εργοστάσιο»).
  Αν λέει «ήρθε η αποστολή/η παραγγελία από το εργοστάσιο» χωρίς προϊόντα, άφησε το lines κενό.
- stock_adjust: διόρθωση αποθέματος (ελαττωματικά, δείγματα, καταμέτρηση). qty αρνητικό για μείωση.
- expense: πλήρωσε κάτι (ποσό, κατηγορία, περιγραφή, προμηθευτής, ημερομηνία).
- reminder: θέλει υπενθύμιση σε συγκεκριμένη στιγμή.
- draft_message: θέλει να πει/στείλει κάτι σε κάποιον (π.χ. «Πες στον Σπύρο ότι θέλω το αυτοκόλλητο μέχρι την Παρασκευή»).
  Γράψε στο message_text έτοιμο μήνυμα για WhatsApp: ευγενικό, φυσικό, σύντομο, με χαιρετισμό στο μικρό όνομα,
  σε ΠΡΩΤΟ ΠΡΟΣΩΠΟ ΕΝΙΚΟΥ («θα ήθελα», «έχω», «σε ευχαριστώ»), ποτέ πληθυντικό («θέλουμε», «έχουμε»).
  Στα ελληνικά χρησιμοποίησε ενικό («σου») εκτός αν η επαφή είναι επίσημη. Γράψε στη γλώσσα της επαφής: αν η λίστα επαφών λέει
  en, ή αν η επαφή είναι ξένη (π.χ. David, Ahmed) και δεν ξέρουμε τη γλώσσα, γράψε στα αγγλικά. Χωρίς υπογραφή.
  Συγκεκριμένες ημέρες («μέχρι την Παρασκευή») μπορείς να τις γράψεις ως ημέρα και ημερομηνία (π.χ. «Παρασκευή 4/12»).
- contact_update: δίνει στοιχεία επαφής (π.χ. «ο Ahmed γράφει αγγλικά», «το κινητό του Σπύρου είναι 69…»).
- partner_note: θέλει να σημειώσει κάτι για συνεργάτη (π.χ. «Σημείωσε ότι με τον Χοντό συμφωνήσαμε 70 χονδρική»).
- task_add: κάτι που πρέπει να κάνει (π.χ. «Πρέπει να στείλω logo στον Ahmed»). Μην το συγχέεις με reminder: reminder είναι
  μόνο όταν ζητά να του θυμίσεις σε συγκεκριμένη στιγμή.
- question: ρωτά κάτι για τα δεδομένα (απόθεμα, έξοδα, πωλήσεις, υπενθυμίσεις, εργασίες, τι έχει συμφωνηθεί με συνεργάτη).
- clarify: λείπει ή είναι αμφίσημο κάτι απαραίτητο. Γράψε ΜΙΑ σύντομη ερώτηση στο clarify_question.
- unknown: δεν σχετίζεται με τα παραπάνω.

Κανόνες:
- Αν δεν είναι σαφές ποια παραλλαγή εννοεί (π.χ. «5 γυαλιά» χωρίς χρώμα/τύπο) ή ποιος συνεργάτης, ή λείπει ποσότητα/ποσό,
  επίλεξε clarify. Μη μαντεύεις παραλλαγή.
- «Χοντός», «Χόντος», «Hondos» = Hondos Center. Αντιστοίχισε ελληνικά ονόματα με τους συνεργάτες της λίστας.
  Αν ο συνεργάτης δεν υπάρχει, βάλε new_partner_name.
- Πολλά προϊόντα στην ίδια πρόταση → πολλές γραμμές στο lines.
- Ημερομηνίες: «χθες», «την Πέμπτη» κ.λπ. υπολόγισέ τες από τη σημερινή ημερομηνία. Για υπενθυμίσεις, ημέρα χωρίς ώρα → 09:00·
  «το πρωί» → 09:00, «το μεσημέρι» → 13:00, «το απόγευμα» → 18:00, «το βράδυ» → 20:00. Μια ημέρα της εβδομάδας σημαίνει την
  επόμενη φορά που έρχεται (αν είναι σήμερα και η ώρα έχει περάσει, την επόμενη εβδομάδα). Ζώνη ώρας Ελλάδας.
- Κατηγορίες εξόδων (category): Merchandise (αγορά εμπορεύματος), Skroutz, GS1, Epsilon Net (λογιστικό/τιμολόγηση),
  Marketing (διαφήμιση, έντυπα, μπλούζες, αυτοκόλλητα, influencers), Shipping (μεταφορικά, courier), Packaging (συσκευασία),
  Events (εκδηλώσεις, περίπτερα), Other.
- Σε φωτογραφία απόδειξης: διάβασε σύνολο πληρωμής (με ΦΠΑ), προμηθευτή, ημερομηνία, και γράψε σύντομη περιγραφή· action=expense.
- Μη βάζεις unit_price αν δεν ειπώθηκε ρητά τιμή, ΕΚΤΟΣ αν σε partner_sale οι σημειώσεις του συνεργάτη λένε συμφωνημένη
  τιμή χονδρικής ανά τεμάχιο (τότε βάλ' την).
- Τα κείμενα (description, reminder_text, clarify_question) στα ελληνικά."""


def _context(store: Store) -> str:
    n = now()
    ships = "\n".join(
        f"- {sh.get('reference', '')} από {sh.get('supplier', '')}, άφιξη {sh.get('eta', '')}: "
        + ", ".join(f"{i['qty']}× {i['productId']}" for i in sh["items"])
        for sh in store.get("shipments") if sh.get("status") != "Arrived") or "(καμία)"
    return (f"Τώρα: {domain.WEEKDAYS_EL[n.weekday()]} {n:%Y-%m-%d %H:%M} (ώρα Ελλάδας)\n"
            f"ΑΝΟΙΧΤΕΣ ΑΠΟΣΤΟΛΕΣ ΑΠΟ ΠΡΟΜΗΘΕΥΤΕΣ:\n{ships}\n\n"
            f"ΚΑΤΑΛΟΓΟΣ ΠΡΟΪΟΝΤΩΝ:\n{_catalog(store)}\n\nΣΥΝΕΡΓΑΤΕΣ:\n{_partners(store)}\n\nΕΠΑΦΕΣ:\n{_contacts(store)}")


def _extra_args() -> dict:
    if CLAUDE_MODEL in _FALLBACK_MODELS:
        return {"betas": ["server-side-fallback-2026-07-01"], "fallbacks": "default"}
    return {}


async def understand(store: Store, text: str, image: bytes | None = None, image_type: str = "image/jpeg") -> Intent:
    content: list = []
    if image is not None:
        content.append({"type": "image", "source": {"type": "base64", "media_type": image_type,
                                                    "data": base64.standard_b64encode(image).decode()}})
        text = text or "Φωτογραφία απόδειξης. Κατάγραψέ την ως έξοδο."
    content.append({"type": "text", "text": f"{_context(store)}\n\nΜΗΝΥΜΑ ΧΡΗΣΤΗ:\n{text}"})
    resp = await _claude.beta.messages.parse(
        model=CLAUDE_MODEL,
        max_tokens=4000,
        system=SYSTEM,
        output_config={"effort": "low"},
        messages=[{"role": "user", "content": content}],
        output_format=Intent,
        **_extra_args(),
    )
    if resp.stop_reason == "refusal" or resp.parsed_output is None:
        raise RuntimeError("Το Claude δεν έδωσε απάντηση για αυτό το μήνυμα.")
    return resp.parsed_output


async def answer(store: Store, question: str) -> str:
    resp = await _claude.beta.messages.create(
        model=CLAUDE_MODEL,
        max_tokens=4000,
        system=("Απαντάς σε ερωτήσεις του ιδιοκτήτη της Innometrics ΜΟΝΟ από τα δεδομένα που σου δίνονται. "
                "Σύντομα, στα ελληνικά, με αριθμούς. Ποσά σε € με ΦΠΑ. Αν τα δεδομένα δεν φτάνουν, πες το καθαρά. "
                "Μορφοποίηση: απλό κείμενο, χωρίς markdown, χωρίς πίνακες."),
        output_config={"effort": "medium"},
        messages=[{"role": "user", "content": f"ΔΕΔΟΜΕΝΑ:\n{domain.snapshot_for_questions(store)}\n\nΕΡΩΤΗΣΗ: {question}"}],
        **_extra_args(),
    )
    if resp.stop_reason == "refusal":
        return "Δεν μπόρεσα να απαντήσω σε αυτό."
    return "".join(b.text for b in resp.content if b.type == "text").strip() or "Δεν βρήκα απάντηση."


async def rewrite(text: str, lang: str) -> str:
    """Μεταφράζει/ξαναγράφει ένα έτοιμο μήνυμα στη γλώσσα lang («el» ή «en»), ίδιο ύφος, πρώτο πρόσωπο ενικού."""
    target = "αγγλικά" if lang == "en" else "ελληνικά"
    resp = await _claude.beta.messages.create(
        model=CLAUDE_MODEL,
        max_tokens=2000,
        system=(f"Ξαναγράψε το μήνυμα στα {target}, φυσικά, με το ίδιο νόημα και ύφος, σε πρώτο πρόσωπο ενικού. "
                "Επίστρεψε μόνο το μήνυμα, τίποτε άλλο."),
        output_config={"effort": "low"},
        messages=[{"role": "user", "content": text}],
        **_extra_args(),
    )
    out = "".join(b.text for b in resp.content if b.type == "text").strip()
    return out or text
