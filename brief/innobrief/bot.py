"""Telegram side: /brief, /week, /settings, the three buttons, and the 09:00 schedule.

Use it in two ways:
  * inside the voice bot (recommended, one program listens to the bot):  innobrief.bot.register(application)
  * on its own, only until the voice bot is live:                          python -m innobrief run

The schedule uses the bot's built-in scheduler (APScheduler, via python-telegram-bot's JobQueue)
with the Europe/Athens time zone. It survives restarts: on every start the job is created again
from the saved settings, and if the server was down at send time, the missed brief is sent as soon
as it comes back (up to 3 hours late; after that it waits for the next day).
"""
from __future__ import annotations

import asyncio
import logging
import os
import re
from datetime import datetime, time as dtime, timedelta

from telegram import InlineKeyboardButton, InlineKeyboardMarkup, Update
from telegram.constants import ParseMode
from telegram.ext import Application, CallbackQueryHandler, CommandHandler, ContextTypes, filters

from . import core
from .compute import SECTION_KEYS

log = logging.getLogger("innobrief")
JOB = "innobrief-daily"
CATCH_UP = timedelta(hours=3)


def owner_chat_id() -> int:
    return int(os.environ["TELEGRAM_CHAT_ID"])


def _markup(buttons):
    if not buttons:
        return None
    return InlineKeyboardMarkup([[InlineKeyboardButton(b["text"], callback_data=b["callback_data"]) for b in row] for row in buttons])


async def _send(app: Application, kind: str) -> None:
    msg = await asyncio.to_thread(core.build, kind)
    await app.bot.send_message(owner_chat_id(), msg["text"], parse_mode=ParseMode.HTML,
                               reply_markup=_markup(msg["buttons"]), disable_web_page_preview=True)


# ---------------- schedule ----------------
def _kind_for(day: datetime) -> str:
    return "weekly" if day.weekday() == 0 else "daily"  # Monday: the weekly summary instead of the daily one


async def scheduled(ctx: ContextTypes.DEFAULT_TYPE) -> None:
    today = core.now().date().isoformat()
    st = core.load_state()
    if st.get("last_sent") == today:
        return  # already sent today (e.g. a catch-up after a restart)
    await _send(ctx.application, _kind_for(core.now()))
    st = core.load_state()
    st["last_sent"] = today
    core.save_state(st)


def schedule(app: Application) -> None:
    jq = app.job_queue
    for j in jq.get_jobs_by_name(JOB):
        j.schedule_removal()
    hh, mm = (int(x) for x in core.prefs().send_time.split(":"))
    jq.run_daily(scheduled, time=dtime(hh, mm, tzinfo=core.TZ), name=JOB, job_kwargs={"misfire_grace_time": 3600, "coalesce": True})
    # Catch up after a restart: past today's send time, not yet sent, and not too late.
    now = core.now()
    due = now.replace(hour=hh, minute=mm, second=0, microsecond=0)
    if due <= now < due + CATCH_UP and core.load_state().get("last_sent") != now.date().isoformat():
        jq.run_once(scheduled, when=5, name=JOB + "-catchup")
    log.info("brief scheduled daily at %02d:%02d %s", hh, mm, core.TZ)


# ---------------- commands ----------------
async def cmd_brief(update: Update, ctx: ContextTypes.DEFAULT_TYPE) -> None:
    await _send(ctx.application, "daily")


async def cmd_week(update: Update, ctx: ContextTypes.DEFAULT_TYPE) -> None:
    await _send(ctx.application, "weekly")


def _settings_text() -> str:
    p = core.prefs()
    on = [core.SECTION_LABELS[k] for k in SECTION_KEYS if p.sections[k]]
    off = [core.SECTION_LABELS[k] for k in SECTION_KEYS if not p.sections[k]]
    return ("⚙️ <b>Ρυθμίσεις ενημέρωσης</b>\n"
            f"⏰ Ώρα: <b>{p.send_time}</b> (ώρα Ελλάδας · Δευτέρα έρχεται η εβδομαδιαία)\n"
            f"📦 Όριο Χοντός: <b>{p.hondos_min}</b> · Όριο αποθήκη: <b>{p.central_min}</b>\n"
            f"🏭 Παράδοση εργοστασίου: {p.lead_days} μέρες\n"
            f"Ενότητες: {', '.join(on) or '—'}" + (f"\nΚρυμμένες: {', '.join(off)}" if off else "") +
            "\n\nΓια άλλη τιμή γράψε π.χ.\n<code>/settings ώρα 08:15</code>\n<code>/settings χοντός 4</code>\n"
            "<code>/settings αποθήκη 12</code>\n<code>/settings παράδοση 20</code>")


def _settings_buttons():
    p = core.prefs()
    times = ["07:30", "08:00", "08:30", "09:00", "09:30", "10:00"]
    rows = [[InlineKeyboardButton(("• " if t == p.send_time else "") + t, callback_data=f"brief:set:time:{t}") for t in times[:3]],
            [InlineKeyboardButton(("• " if t == p.send_time else "") + t, callback_data=f"brief:set:time:{t}") for t in times[3:]],
            [InlineKeyboardButton(f"Χοντός −", callback_data="brief:set:hondos:-1"),
             InlineKeyboardButton(f"Χοντός +", callback_data="brief:set:hondos:1"),
             InlineKeyboardButton(f"Αποθήκη −", callback_data="brief:set:central:-1"),
             InlineKeyboardButton(f"Αποθήκη +", callback_data="brief:set:central:1")]]
    secs = [InlineKeyboardButton(("✅ " if p.sections[k] else "❌ ") + core.SECTION_LABELS[k][2:], callback_data=f"brief:set:sec:{k}")
            for k in SECTION_KEYS]
    rows += [secs[i:i + 2] for i in range(0, len(secs), 2)]
    return InlineKeyboardMarkup(rows)


_NUM_KEYS = {"χοντος": "hondos_min", "χοντός": "hondos_min", "hondos": "hondos_min",
             "αποθηκη": "central_min", "αποθήκη": "central_min", "central": "central_min",
             "παραδοση": "lead_days", "παράδοση": "lead_days"}


async def cmd_settings(update: Update, ctx: ContextTypes.DEFAULT_TYPE) -> None:
    args = [a.lower() for a in (ctx.args or [])]
    if len(args) >= 2:
        p = core.prefs()
        key, val = args[0], args[1]
        if key in ("ώρα", "ωρα", "time") and re.fullmatch(r"([01]?\d|2[0-3])[:.][0-5]\d", val):
            h, m = re.split(r"[:.]", val)
            p.send_time = f"{int(h):02d}:{m}"
        elif key in _NUM_KEYS and val.isdigit() and 0 <= int(val) <= 999:
            setattr(p, _NUM_KEYS[key], int(val))
        else:
            await update.effective_chat.send_message("Δεν το κατάλαβα. Παράδειγμα: /settings ώρα 08:15 ή /settings χοντός 4")
            return
        core.save_prefs(p)
        schedule(ctx.application)
    await update.effective_chat.send_message(_settings_text(), parse_mode=ParseMode.HTML, reply_markup=_settings_buttons())


async def on_button(update: Update, ctx: ContextTypes.DEFAULT_TYPE) -> None:
    q = update.callback_query
    if not q.message or q.message.chat.id != owner_chat_id():
        return
    parts = (q.data or "").split(":")
    if parts[:2] == ["brief", "set"]:
        p = core.prefs()
        what, val = parts[2], parts[3]
        if what == "time":
            p.send_time = val
        elif what == "hondos":
            p.hondos_min = max(0, p.hondos_min + int(val))
        elif what == "central":
            p.central_min = max(0, p.central_min + int(val))
        elif what == "sec" and val in p.sections:
            p.sections[val] = not p.sections[val]
        core.save_prefs(p)
        if what == "time":
            schedule(ctx.application)
        await q.answer("Αποθηκεύτηκε")
        await q.edit_message_text(_settings_text(), parse_mode=ParseMode.HTML, reply_markup=_settings_buttons())
        return
    kind = parts[1] if len(parts) == 2 and parts[1] in ("stock", "tasks", "money") else None
    if not kind:
        await q.answer()
        return
    await q.answer()
    msg = await asyncio.to_thread(core.build, kind)
    await ctx.bot.send_message(owner_chat_id(), msg["text"], parse_mode=ParseMode.HTML)


def register(app: Application) -> None:
    """Adds the brief to an existing python-telegram-bot Application (the voice bot)."""
    only_me = filters.Chat(chat_id=owner_chat_id())
    app.add_handler(CommandHandler("brief", cmd_brief, filters=only_me))
    app.add_handler(CommandHandler("week", cmd_week, filters=only_me))
    app.add_handler(CommandHandler("settings", cmd_settings, filters=only_me))
    app.add_handler(CallbackQueryHandler(on_button, pattern=r"^brief:"))
    schedule(app)


def run() -> None:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(name)s %(levelname)s %(message)s")
    app = Application.builder().token(os.environ["TELEGRAM_BOT_TOKEN"]).build()
    register(app)
    app.run_polling(allowed_updates=["message", "callback_query"])
