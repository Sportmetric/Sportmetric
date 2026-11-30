"""
Innometrics Telegram bot — σημείο εκκίνησης.

Ροή: φωνητικό/κείμενο/φωτογραφία → (speech-to-text) → Claude καταλαβαίνει → πρόταση με κουμπιά
[✅ Εκτέλεση] [✏️ Διόρθωση] [❌ Ακύρωση] → τίποτα δεν γράφεται πριν πατηθεί ✅.

Απαντά ΜΟΝΟ στο chat με id = OWNER_CHAT_ID. Όλα τα κλειδιά έρχονται από μεταβλητές περιβάλλοντος.
"""
from __future__ import annotations

import html
import io
import json
import logging
import os
import re
import secrets
from datetime import datetime, timedelta
from urllib.parse import quote

from telegram import CopyTextButton, InlineKeyboardButton, InlineKeyboardMarkup, Update
from telegram.constants import ParseMode
from telegram.ext import (
    Application, ApplicationHandlerStop, CallbackQueryHandler, CommandHandler, ContextTypes,
    MessageHandler, TypeHandler, filters,
)

import ai
import domain
from store import Store, now, TZ

logging.basicConfig(format="%(asctime)s %(levelname)s %(name)s: %(message)s", level=logging.INFO)
logging.getLogger("httpx").setLevel(logging.WARNING)
log = logging.getLogger("innobot")

TOKEN = os.environ["TELEGRAM_BOT_TOKEN"]
OWNER = int(os.environ["OWNER_CHAT_ID"]) if os.environ.get("OWNER_CHAT_ID") else None
store = Store(os.environ.get("DATA_DIR", "./data"))

HELP = """👋 <b>Innometrics bot</b>

Στείλε μου φωνητικό ή γραπτό μήνυμα, π.χ.:
• «Πήγα 5 φωτοχρωμικά στον Χοντό»
• «Ο Χοντός πούλησε 3 ηλίου»
• «Ήρθαν 30 φωτοχρωμικά και 20 ηλίου από το εργοστάσιο»
• «Πλήρωσα 70 ευρώ στον τυπογράφο για μπλούζες» (ή φωτογραφία απόδειξης)
• «Θύμισέ μου την Πέμπτη να πάρω τον David αν δεν με πάρει»
• «Πες στον Σπύρο ότι θέλω το αυτοκόλλητο μέχρι την Παρασκευή»
• «Σημείωσε ότι με τον Χοντό συμφωνήσαμε 70 χονδρική»
• «Πρέπει να στείλω logo στον Ahmed»
• «Πόσα φωτοχρωμικά έχει ο Χοντός;» · «Πόσα ξοδέψαμε τον Νοέμβριο;» · «Τι έχουμε συμφωνήσει με τον Χοντό;»

Πάντα σου δείχνω τι κατάλαβα και περιμένω ✅ πριν κάνω οτιδήποτε.

<b>Εντολές</b>
/stock απόθεμα ανά σημείο
/todo εργασίες (πάτα για να σημειώσεις ότι έγινε)
/reminders εκκρεμείς υπενθυμίσεις
/log τελευταίες ενέργειες
/undo αναίρεση της τελευταίας ενέργειας
/export backup για το Control Center (Settings → Import backup)
Για να φορτώσεις δεδομένα από το Control Center, στείλε μου το αρχείο του «Export backup»."""


# ---------------- ασφάλεια ----------------
async def gatekeeper(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    """Τρέχει πριν από κάθε άλλο handler. Αγνοεί σιωπηλά όποιον δεν είναι ο ιδιοκτήτης."""
    chat = update.effective_chat
    if OWNER is None:
        # Πρώτη ρύθμιση: λέμε μόνο το chat id, ώστε να μπει στο OWNER_CHAT_ID.
        if chat and update.message:
            await update.message.reply_text(f"Το chat id σου είναι {chat.id}. Βάλ' το στη μεταβλητή OWNER_CHAT_ID και κάνε επανεκκίνηση.")
        raise ApplicationHandlerStop
    if chat is None or chat.id != OWNER:
        log.warning("Αγνοήθηκε μήνυμα από chat %s", chat.id if chat else "?")
        if update.callback_query:
            await update.callback_query.answer()
        raise ApplicationHandlerStop


# ---------------- βοηθητικά ----------------
def plain(text: str) -> str:
    return html.unescape(re.sub(r"<[^>]+>", "", text))


def summary_line(text: str) -> str:
    s = "; ".join(l.strip("• ").strip() for l in plain(text).splitlines() if l.strip())
    return s[:300]


def pending(context: ContextTypes.DEFAULT_TYPE) -> dict:
    return context.bot_data.setdefault("pending", {})


def approval_keyboard(pid: str) -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup([[
        InlineKeyboardButton("✅ Εκτέλεση", callback_data=f"ok:{pid}"),
        InlineKeyboardButton("✏️ Διόρθωση", callback_data=f"fix:{pid}"),
        InlineKeyboardButton("❌ Ακύρωση", callback_data=f"no:{pid}"),
    ]])


async def reply(update: Update, text: str, **kw):
    return await update.effective_chat.send_message(text, parse_mode=ParseMode.HTML, disable_web_page_preview=True, **kw)


# ---------------- κύρια ροή ----------------
async def process(update: Update, context: ContextTypes.DEFAULT_TYPE, text: str,
                  image: bytes | None = None, image_type: str = "image/jpeg") -> None:
    awaiting = context.bot_data.pop("await", None)
    full = text
    if awaiting:
        if awaiting["kind"] == "fix":
            full = (f"ΑΡΧΙΚΟ ΜΗΝΥΜΑ: {awaiting['base']}\nΤΙ ΕΙΧΑ ΚΑΤΑΛΑΒΕΙ: {awaiting['understood']}\n"
                    f"ΔΙΟΡΘΩΣΗ ΤΟΥ ΧΡΗΣΤΗ: {text}\n(Φτιάξε την πρόθεση με βάση τη διόρθωση.)")
        else:
            full = f"ΑΡΧΙΚΟ ΜΗΝΥΜΑ: {awaiting['base']}\nΕΡΩΤΗΣΗ ΜΟΥ: {awaiting['question']}\nΑΠΑΝΤΗΣΗ ΤΟΥ ΧΡΗΣΤΗ: {text}"
        image = image or awaiting.get("image")
        image_type = awaiting.get("image_type", image_type)

    await update.effective_chat.send_action("typing")
    try:
        intent = await ai.understand(store, full, image, image_type)
    except Exception:
        log.exception("understand failed")
        await reply(update, "⚠️ Κάτι πήγε στραβά με την κατανόηση του μηνύματος. Δοκίμασε ξανά σε λίγο.")
        return

    def ask(question: str) -> None:
        context.bot_data["await"] = {"kind": "clarify", "base": full, "question": question, "image": image, "image_type": image_type}

    if intent.action == "question":
        await update.effective_chat.send_action("typing")
        try:
            ans = await ai.answer(store, intent.question or text)
        except Exception:
            log.exception("answer failed")
            ans = "⚠️ Δεν μπόρεσα να απαντήσω τώρα. Δοκίμασε ξανά σε λίγο."
        await reply(update, html.escape(ans))
        return
    if intent.action == "clarify":
        q = intent.clarify_question or "Μπορείς να μου πεις λίγο περισσότερα;"
        ask(q)
        await reply(update, f"❓ {html.escape(q)}")
        return
    if intent.action == "draft_message":
        await show_draft(update, context, intent, text, full)
        return
    if intent.action == "unknown":
        await reply(update, "🤔 Δεν κατάλαβα τι να κάνω. Γράψε /help για παραδείγματα.")
        return

    try:
        prop = domain.build_proposal(store, intent)
    except domain.NeedsInfo as e:
        ask(str(e))
        await reply(update, f"❓ {html.escape(str(e))}")
        return

    pid = secrets.token_hex(4)
    pending(context)[pid] = {"proposal": prop, "source": text, "full": full, "understood": intent.model_dump_json(),
                             "image": image, "image_type": image_type}
    body = prop.text
    if prop.warnings:
        body += "\n\n⚠️ " + "\n⚠️ ".join(html.escape(w) for w in prop.warnings)
    await reply(update, body, reply_markup=approval_keyboard(pid))


# ---------------- μηνύματα σε επαφές ----------------
def wa_number(phone: str | None) -> str | None:
    digits = re.sub(r"\D", "", phone or "")
    if len(digits) == 10 and digits.startswith(("69", "2")):
        digits = "30" + digits  # ελληνικό νούμερο χωρίς κωδικό χώρας
    return digits if len(digits) >= 10 else None


def draft_view(item: dict) -> tuple[str, InlineKeyboardMarkup]:
    lang_el = {"el": "ελληνικά", "en": "αγγλικά"}.get(item["lang"], "")
    text = (f"✉️ <b>Μήνυμα για {html.escape(item['contact'])}</b>{f' ({lang_el})' if lang_el else ''}\n\n"
            f"<pre>{html.escape(item['draft'])}</pre>\n<i>Δεν στέλνεται από εδώ: αντέγραψέ το και στείλ' το από WhatsApp.</i>")
    row1 = []
    if len(item["draft"]) <= 256:
        row1.append(InlineKeyboardButton("📋 Αντιγραφή", copy_text=CopyTextButton(item["draft"])))
    else:
        text += "\n<i>(Μεγάλο κείμενο: πάτα πάνω στο πλαίσιο για αντιγραφή.)</i>"
    contact = domain.find_contact(store, item["contact"])
    if contact and (num := wa_number(contact.get("phone"))):
        row1.append(InlineKeyboardButton("💬 WhatsApp", url=f"https://wa.me/{num}?text={quote(item['draft'])}"))
    other = "en" if item["lang"] != "en" else "el"
    row2 = [
        InlineKeyboardButton("🇬🇧 Στα αγγλικά" if other == "en" else "🇬🇷 Στα ελληνικά", callback_data=f"lang:{item['pid']}"),
        InlineKeyboardButton("✏️ Διόρθωση", callback_data=f"fix:{item['pid']}"),
        InlineKeyboardButton("❌ Κλείσιμο", callback_data=f"no:{item['pid']}"),
    ]
    return text, InlineKeyboardMarkup([r for r in (row1, row2) if r])


async def show_draft(update: Update, context: ContextTypes.DEFAULT_TYPE, intent, source: str, full: str) -> None:
    name = (intent.contact_name or "").strip()
    if not name or not (intent.message_text or "").strip():
        context.bot_data["await"] = {"kind": "clarify", "base": full, "question": "Σε ποιον και τι να του πω;"}
        await reply(update, "❓ Σε ποιον και τι να του πω;")
        return
    contact = domain.find_contact(store, name)
    pid = secrets.token_hex(4)
    item = {"pid": pid, "contact": contact["name"] if contact else name, "draft": intent.message_text.strip(),
            "lang": intent.language or (contact or {}).get("lang") or "el", "full": full,
            "understood": intent.model_dump_json(), "source": source}
    pending(context)[pid] = item
    store.apply("draft", f"Μήνυμα προς {item['contact']}: {item['draft'][:80]}", [], source)
    text, kb = draft_view(item)
    await reply(update, text, reply_markup=kb)


async def switch_language(update: Update, context: ContextTypes.DEFAULT_TYPE, pid: str) -> None:
    q = update.callback_query
    item = pending(context).get(pid)
    if not item:
        await q.answer("Αυτό το μήνυμα έληξε. Ζήτα το ξανά.", show_alert=True)
        return
    await q.answer("Το ξαναγράφω…")
    target = "en" if item["lang"] != "en" else "el"
    try:
        item["draft"] = await ai.rewrite(item["draft"], target)
    except Exception:
        log.exception("rewrite failed")
        await q.answer("Δεν τα κατάφερα, δοκίμασε ξανά.", show_alert=True)
        return
    item["lang"] = target
    # Θυμάμαι τη γλώσσα της επαφής για την επόμενη φορά.
    contact = domain.find_contact(store, item["contact"])
    if not contact or contact.get("lang") != target:
        new = dict(contact) if contact else {"id": domain.new_id("cnt"), "name": item["contact"], "lang": None, "phone": "", "note": ""}
        new["lang"] = target
        store.apply("contact_update", f"Γλώσσα επαφής {new['name']}: {'αγγλικά' if target == 'en' else 'ελληνικά'}",
                    [{"collection": "contacts", "after": new}])
    text, kb = draft_view(item)
    await q.edit_message_text(text, parse_mode=ParseMode.HTML, reply_markup=kb)


# ---------------- εργασίες ----------------
def todo_view() -> tuple[str, InlineKeyboardMarkup | None]:
    tasks = domain.open_tasks(store)
    if not tasks:
        return "🎉 Δεν υπάρχουν ανοιχτές εργασίες.", None
    today = domain.today_iso()
    prio = {"High": "🔴", "Medium": "🟡", "Low": "🟢"}
    rows, buttons = ["📋 <b>Εργασίες</b>"], []
    for n, t in enumerate(tasks[:30], 1):
        due = ""
        if t.get("due"):
            due = f" · {'⚠️ ' if t['due'] < today else ''}{domain.date_el(t['due'])}"
        rows.append(f"{n}. {prio.get(t.get('priority'), '')} {html.escape(t['title'])}{due}")
        buttons.append([InlineKeyboardButton(f"☑️ {n}. {t['title'][:40]}", callback_data=f"done:{t['id']}")])
    rows.append("\n<i>Πάτα μια εργασία όταν γίνει.</i>")
    return "\n".join(rows), InlineKeyboardMarkup(buttons)


async def cmd_todo(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    text, kb = todo_view()
    await reply(update, text, reply_markup=kb)


async def mark_done(update: Update, context: ContextTypes.DEFAULT_TYPE, task_id: str) -> None:
    q = update.callback_query
    t = store.find("tasks", task_id)
    if not t or t.get("done"):
        await q.answer("Έχει ήδη γίνει.")
    else:
        store.apply("task_done", f"Ολοκληρώθηκε: {t['title']}", [{"collection": "tasks", "after": {**t, "done": True}}])
        await q.answer("✅ Έγινε")
    text, kb = todo_view()
    await q.edit_message_text(text, parse_mode=ParseMode.HTML, reply_markup=kb)


async def on_text(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    await process(update, context, update.message.text.strip())


async def on_voice(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    media = update.message.voice or update.message.audio
    await update.effective_chat.send_action("typing")
    f = await media.get_file()
    data = bytes(await f.download_as_bytearray())
    try:
        text = await ai.transcribe(data, "voice.ogg" if update.message.voice else (media.file_name or "audio.mp3"))
    except Exception:
        log.exception("transcribe failed")
        await reply(update, "⚠️ Δεν μπόρεσα να μετατρέψω το φωνητικό σε κείμενο. Δοκίμασε ξανά ή γράψ' το.")
        return
    if not text:
        await reply(update, "🔇 Δεν άκουσα τίποτα. Ξαναδοκίμασε;")
        return
    await reply(update, f"🎙️ <i>«{html.escape(text)}»</i>")
    await process(update, context, text)


async def on_photo(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    msg = update.message
    if msg.photo:
        f = await msg.photo[-1].get_file()
        mime = "image/jpeg"
    else:
        f = await msg.document.get_file()
        mime = msg.document.mime_type or "image/jpeg"
    if mime not in ("image/jpeg", "image/png", "image/gif", "image/webp"):
        await reply(update, "⚠️ Στείλε την απόδειξη ως φωτογραφία (JPG ή PNG).")
        return
    data = bytes(await f.download_as_bytearray())
    await reply(update, "🧾 Διαβάζω την απόδειξη…")
    await process(update, context, (msg.caption or "").strip(), image=data, image_type=mime)


async def on_json(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    doc = update.message.document
    f = await doc.get_file()
    try:
        data = json.loads(bytes(await f.download_as_bytearray()).decode("utf-8"))
        preview = store.preview_import(data)
    except Exception as e:
        await reply(update, f"⚠️ Δεν μπορώ να φορτώσω αυτό το αρχείο: {html.escape(str(e))}")
        return
    pid = secrets.token_hex(4)
    pending(context)[pid] = {"import": data}
    counts = "\n".join(f"• {k}: {v}" for k, v in preview["counts"].items())
    kept = sum(len(v) for v in preview["keep"].values())
    text = (f"📂 <b>Φόρτωση backup από το Control Center</b>\n{counts}\n\n"
            "Τα δεδομένα του bot για αποθήκη/έξοδα/παραγγελίες θα αντικατασταθούν από το αρχείο.")
    if kept:
        text += f"\nΚρατάω {kept} καταχωρήσεις που έκανε το bot και δεν υπάρχουν ακόμα στο αρχείο."
    text += "\nΤο απόθεμα στους συνεργάτες και οι υπενθυμίσεις μένουν ως έχουν. Αναιρείται με /undo."
    await reply(update, text, reply_markup=InlineKeyboardMarkup([[
        InlineKeyboardButton("✅ Φόρτωση", callback_data=f"imp:{pid}"),
        InlineKeyboardButton("❌ Ακύρωση", callback_data=f"no:{pid}")]]))


# ---------------- κουμπιά ----------------
async def on_button(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    q = update.callback_query
    kind, _, arg = (q.data or "").partition(":")

    if kind == "snz":
        rid, _, mins = arg.partition(":")
        await snooze(update, context, rid, int(mins))
        return
    if kind == "done":
        await mark_done(update, context, arg)
        return
    if kind == "lang":
        await switch_language(update, context, arg)
        return

    item = pending(context).pop(arg, None)
    if item is None:
        await q.answer("Αυτή η πρόταση έληξε. Στείλε ξανά το μήνυμα.", show_alert=True)
        await q.edit_message_reply_markup(None)
        return
    await q.answer()
    original = q.message.text_html or ""

    if kind == "no":
        await q.edit_message_text(original + ("\n\n<i>Έκλεισε</i>" if "draft" in item else "\n\n❌ <i>Ακυρώθηκε</i>"),
                                  parse_mode=ParseMode.HTML)
        return

    if kind == "imp":
        preview = store.import_backup(item["import"])
        await q.edit_message_text(original + "\n\n✅ <i>Φορτώθηκε</i>", parse_mode=ParseMode.HTML)
        await reschedule_all(context.application)
        return

    if kind == "fix":
        context.bot_data["await"] = {"kind": "fix", "base": item["full"], "understood": item["understood"],
                                     "image": item.get("image"), "image_type": item.get("image_type", "image/jpeg")}
        await q.edit_message_text(original + "\n\n✏️ <i>Πες μου τι να αλλάξω (φωνητικό ή γραπτό).</i>", parse_mode=ParseMode.HTML)
        return

    if kind == "ok":
        prop: domain.Proposal = item["proposal"]
        entry = store.apply(prop.action, summary_line(prop.text), prop.changes, item["source"])
        await q.edit_message_text(original + "\n\n✅ <i>Έγινε</i> · /undo για αναίρεση", parse_mode=ParseMode.HTML)
        for ch in entry["changes"]:
            if ch["collection"] == "reminders" and ch["after"]:
                schedule(context.application, ch["after"])


# ---------------- υπενθυμίσεις ----------------
def schedule(app: Application, rem: dict) -> None:
    for j in app.job_queue.get_jobs_by_name(rem["id"]):
        j.schedule_removal()
    when = datetime.fromisoformat(rem["at"])
    if when.tzinfo is None:
        when = when.replace(tzinfo=TZ)
    app.job_queue.run_once(fire_reminder, when=max(when, now() + timedelta(seconds=2)), name=rem["id"], data=rem["id"])


async def reschedule_all(app: Application) -> None:
    for rem in store.get("reminders"):
        if not rem.get("sent"):
            schedule(app, rem)


async def fire_reminder(context: ContextTypes.DEFAULT_TYPE) -> None:
    rid = context.job.data
    rem = store.find("reminders", rid)
    if not rem or rem.get("sent"):
        return  # αναιρέθηκε ή στάλθηκε ήδη
    late = datetime.fromisoformat(rem["at"]) < now() - timedelta(minutes=5)
    text = f"⏰ <b>Υπενθύμιση</b>\n{html.escape(rem['text'])}"
    if late:
        text += f"\n<i>(ήταν για {domain.datetime_el(rem['at'])})</i>"
    await context.bot.send_message(OWNER, text, parse_mode=ParseMode.HTML, reply_markup=InlineKeyboardMarkup([[
        InlineKeyboardButton("⏰ +1 ώρα", callback_data=f"snz:{rid}:60"),
        InlineKeyboardButton("📅 +1 μέρα", callback_data=f"snz:{rid}:1440"),
    ]]))
    rem["sent"] = True
    store.save_quietly()


async def snooze(update: Update, context: ContextTypes.DEFAULT_TYPE, rid: str, minutes: int) -> None:
    q = update.callback_query
    rem = store.find("reminders", rid)
    if not rem:
        await q.answer("Δεν βρέθηκε η υπενθύμιση.", show_alert=True)
        return
    await q.answer()
    at = (now() + timedelta(minutes=minutes)).replace(second=0, microsecond=0)
    new = {**rem, "id": domain.new_id("rem"), "at": at.isoformat(timespec="minutes"), "sent": False,
           "createdAt": now().isoformat(timespec="seconds")}
    store.apply("reminder", f"Αναβολή υπενθύμισης: {rem['text']} → {domain.datetime_el(new['at'])}",
                [{"collection": "reminders", "after": new}])
    schedule(context.application, new)
    await q.edit_message_text((q.message.text_html or "") + f"\n\n🔁 <i>Θα σου το ξαναθυμίσω {domain.datetime_el(new['at'])}</i>",
                              parse_mode=ParseMode.HTML)


# ---------------- εντολές ----------------
async def cmd_help(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    await reply(update, HELP)


async def cmd_stock(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    await reply(update, domain.stock_report(store))


async def cmd_reminders(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    items = sorted((r for r in store.get("reminders") if not r.get("sent")), key=lambda r: r["at"])
    if not items:
        await reply(update, "Δεν υπάρχουν εκκρεμείς υπενθυμίσεις.")
        return
    await reply(update, "⏰ <b>Υπενθυμίσεις</b>\n" + "\n".join(
        f"• {domain.datetime_el(r['at'])}: {html.escape(r['text'])}" for r in items))


async def cmd_log(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    entries = store.get("log")[-15:]
    if not entries:
        await reply(update, "Το ημερολόγιο είναι άδειο.")
        return
    rows = []
    for e in reversed(entries):
        at = datetime.fromisoformat(e["at"])
        mark = " <s>(αναιρέθηκε)</s>" if e["undone"] else ""
        rows.append(f"• <code>{at:%d/%m %H:%M}</code> {html.escape(e['summary'])}{mark}")
    await reply(update, "📒 <b>Τελευταίες ενέργειες</b>\n" + "\n".join(rows))


async def cmd_undo(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    entry = store.undo_last()
    if not entry:
        await reply(update, "Δεν υπάρχει κάτι για αναίρεση.")
        return
    if entry["action"] == "import":
        await reschedule_all(context.application)
    await reply(update, f"↩️ Αναιρέθηκε: {html.escape(entry['summary'])}")


async def cmd_export(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    data = store.export_backup()
    buf = io.BytesIO(json.dumps(data, ensure_ascii=False, indent=1).encode("utf-8"))
    name = f"innometrics-{now():%Y-%m-%d}.backup.json"
    await update.effective_chat.send_document(buf, filename=name, caption=(
        "Άνοιξε το Control Center → Settings → Import backup και διάλεξε αυτό το αρχείο."))


async def on_error(update: object, context: ContextTypes.DEFAULT_TYPE) -> None:
    log.error("Σφάλμα", exc_info=context.error)
    if isinstance(update, Update) and update.effective_chat and OWNER and update.effective_chat.id == OWNER:
        await update.effective_chat.send_message("⚠️ Κάτι πήγε στραβά. Δοκίμασε ξανά.")


async def post_init(app: Application) -> None:
    await reschedule_all(app)
    await app.bot.set_my_commands([
        ("help", "Τι μπορώ να κάνω"), ("todo", "Εργασίες"), ("stock", "Απόθεμα"), ("reminders", "Υπενθυμίσεις"),
        ("log", "Τελευταίες ενέργειες"), ("undo", "Αναίρεση τελευταίας ενέργειας"), ("export", "Backup για το Control Center"),
    ])


def build_app() -> Application:
    app = Application.builder().token(TOKEN).post_init(post_init).build()
    app.add_handler(TypeHandler(Update, gatekeeper), group=-1)
    app.add_handler(CommandHandler(["start", "help"], cmd_help))
    app.add_handler(CommandHandler("stock", cmd_stock))
    app.add_handler(CommandHandler("todo", cmd_todo))
    app.add_handler(CommandHandler("reminders", cmd_reminders))
    app.add_handler(CommandHandler("log", cmd_log))
    app.add_handler(CommandHandler("undo", cmd_undo))
    app.add_handler(CommandHandler("export", cmd_export))
    app.add_handler(CallbackQueryHandler(on_button))
    app.add_handler(MessageHandler(filters.VOICE | filters.AUDIO, on_voice))
    app.add_handler(MessageHandler(filters.PHOTO | filters.Document.IMAGE, on_photo))
    app.add_handler(MessageHandler(filters.Document.FileExtension("json"), on_json))
    app.add_handler(MessageHandler(filters.TEXT & ~filters.COMMAND, on_text))
    app.add_error_handler(on_error)
    return app


if __name__ == "__main__":
    log.info("Ξεκινάω. Ιδιοκτήτης: %s", OWNER or "(δεν έχει οριστεί ακόμα)")
    build_app().run_polling(allowed_updates=Update.ALL_TYPES)
