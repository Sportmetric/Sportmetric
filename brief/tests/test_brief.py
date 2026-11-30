import json
from datetime import date, datetime

import pytest

from innobrief import core, render
from innobrief.compute import Calc, Prefs

TODAY = date(2026, 12, 3)  # Thursday


def db():
    p = lambda pid, ean: {"id": pid, "model": "W610", "variant": pid, "ean": ean, "cost": 40, "category": "glasses"}
    return {
        "settings": {"vatRate": 0.24, "skroutzCommission": 0.1054, "lowStockThreshold": 5},
        "products": [p("w610-black", "5214004098016"), p("w610-clear", "5214004098023"), p("w610-photochromic", "5214004098030")],
        "stockMovements": [
            {"productId": "w610-black", "qty": 50, "type": "purchase", "unitCost": 30, "date": "2026-10-01"},
            {"productId": "w610-clear", "qty": 8, "type": "purchase", "unitCost": 30, "date": "2026-10-01"},
            {"productId": "w610-photochromic", "qty": 40, "type": "purchase", "unitCost": 30, "date": "2026-10-01"},
        ],
        "shipments": [{"eta": "2026-12-06", "status": "Ordered", "supplier": "factory", "items": [{"productId": "w610-black", "qty": 10}]}],
        "orders": [
            {"id": "1", "number": "IM-1", "date": "2026-12-02", "channel": "Skroutz", "status": "Delivered", "shippingCost": 0,
             "items": [{"productId": "w610-black", "qty": 2, "unitPrice": 149.89}]},
            {"id": "2", "number": "IM-2", "date": "2026-12-02", "channel": "Direct", "status": "Paid", "shippingCost": 0,
             "items": [{"productId": "w610-clear", "qty": 1, "unitPrice": 100}]},
            {"id": "3", "number": "IM-3", "date": "2026-11-28", "channel": "B2B", "status": "Pending", "shippingCost": 0,
             "customer": "Coface", "partnerId": "coface", "items": [{"productId": "w610-black", "qty": 10, "unitPrice": 100}]},
        ],
        "expenses": [{"date": "2026-12-01", "amount": 70, "category": "Marketing"}],
        "partners": [{"id": "hondos-center", "name": "Hondos Center"}, {"id": "coface", "name": "Coface"}],
        "quotes": [],
        "tasks": [
            {"id": "t1", "title": "Στείλε logo στον Ahmed", "due": "2026-12-01", "done": False},
            {"id": "t2", "title": "Τιμολόγιο Coface", "due": "2026-12-03", "done": False},
        ],
        "hondosTransfers": [{"date": "2026-11-20", "productId": "w610-photochromic", "qty": 10}],
        "hondosSales": [{"date": "2026-11-25", "productId": "w610-photochromic", "qty": 7}],
        "reminders": [{"id": "r1", "text": "Πάρε τον David", "at": "2026-12-05T11:00", "done": False}],
        "followups": [
            {"id": "f1", "contact": "Σπύρος", "about": "αυτοκόλλητο", "sentAt": "2026-11-28", "repliedAt": None},
            {"id": "f2", "contact": "Ahmed", "about": "logo", "sentAt": "2026-12-02", "repliedAt": None},
        ],
        "events": [{"id": "e1", "date": "2026-12-08", "kind": "payment", "text": "ΦΠΑ", "amount": 310.5}],
        "invoices": [{"partner": "Hondos", "number": "ΤΠ-12", "amount": 1290, "dueDate": "2026-11-30", "paid": False}],
    }


def calc(d=None, prefs=None):
    return Calc(d or db(), TODAY, prefs or Prefs())


def test_euro_format():
    assert render.eur(1234.5) == "1.234,50€"
    assert render.eur(0) == "0,00€"
    assert render.eur(-12.3) == "−12,30€"
    assert render.eur(1234567.891) == "1.234.567,89€"


def test_yesterday_by_channel():
    y = calc().yesterday()
    assert y["by"]["Skroutz"]["units"] == 2
    assert y["by"]["DM"]["gross"] == 100
    assert y["by"]["B2B"]["orders"] == 0  # the B2B order was 5 days earlier
    # Skroutz profit = 299.78/1.24 - fee - 2x30
    assert y["by"]["Skroutz"]["profit"] == pytest.approx(299.78 / 1.24 - 299.78 * 0.1054 / 1.24 - 60)
    assert y["week_avg"]["gross"] == pytest.approx(1000 / 7)


def test_stock_and_reorder():
    rows = {v["name"]: v for v in calc().stock()["variants"]}
    assert rows["Sunglass"]["central"] == 50 - 2 - 10
    assert rows["Clear anti-blue"]["central"] == 7 and rows["Clear anti-blue"]["central_low"]
    assert rows["Clear anti-blue"]["order"] > 0
    ph = rows["Photochromic"]
    assert ph["central"] == 30 and ph["hondos"] == 3 and ph["hondos_low"]
    assert ph["send_hondos"] > 0  # the warehouse has spare stock for Hondos
    assert rows["Sunglass"]["hondos"] is None  # Hondos never carried it: no alert


def test_agenda_and_waiting():
    c = calc()
    ag = c.agenda()
    assert [i["text"] for i in ag["overdue"]] == ["Στείλε logo στον Ahmed"]
    assert [i["text"] for i in ag["today"]] == ["Τιμολόγιο Coface"]
    up = [i["text"] for i in ag["upcoming"]]
    assert "Πάρε τον David" in up and "ΦΠΑ" in up and any("Παράδοση" in t for t in up)
    assert [w["contact"] for w in c.waiting()] == ["Σπύρος"]  # Ahmed was only 1 day ago


def test_money_owed():
    m = calc().money()
    assert m["cur"]["expenses"] == 70
    who = {x["who"]: x for x in m["owed"]}
    assert who["Hondos"]["late_days"] == 3
    assert who["Coface"]["amount"] == 1000


def test_daily_text_shape(monkeypatch):
    text = render.daily(calc(), [], "Πάρε τηλέφωνο τον Χοντό", "Πέμπτη 3/12")
    order = ["📊", "📦", "✅", "⏳", "📅", "💶", "🎯"]
    pos = [text.index(x) for x in order]
    assert pos == sorted(pos)
    assert "🔴 Στείλε logo στον Ahmed" in text
    assert "1.290,00€" in text


def test_empty_sections_hidden():
    d = db()
    for k in ("tasks", "reminders", "followups", "events", "invoices", "shipments"):
        d[k] = []
    d["partners"] = []
    d["orders"] = []
    text = render.daily(calc(d), [], None, "x")
    assert "✅" not in text and "⏳" not in text and "📅" not in text and "📊" not in text


def test_section_toggle():
    p = Prefs()
    p.sections["stock"] = False
    assert "📦" not in render.daily(calc(prefs=p), [], None, "x")


def test_missing_source_never_shows_numbers(tmp_path, monkeypatch):
    monkeypatch.setenv("BRIEF_STATE_FILE", str(tmp_path / "s.json"))
    out = core.build("daily", source=str(tmp_path / "missing.json"))
    assert "Δεν φορτώθηκαν δεδομένα από" in out["text"] and "€" not in out["text"]


def test_build_with_failed_claude(tmp_path, monkeypatch):
    f = tmp_path / "d.json"
    f.write_text(json.dumps(db()), encoding="utf-8")
    monkeypatch.setenv("BRIEF_STATE_FILE", str(tmp_path / "s.json"))
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    out = core.build("daily", at=datetime(2026, 12, 3, 9, 0, tzinfo=core.TZ), source=str(f))
    assert "Claude API" in out["text"] and "Πρώτη προτεραιότητα σήμερα:" in out["text"]
    assert out["buttons"][0][0]["callback_data"] == "brief:stock"


def test_prefs_roundtrip(tmp_path, monkeypatch):
    monkeypatch.setenv("BRIEF_STATE_FILE", str(tmp_path / "s.json"))
    p = core.prefs()
    p.send_time, p.hondos_min = "08:15", 3
    p.sections["money"] = False
    core.save_prefs(p)
    q = core.prefs()
    assert (q.send_time, q.hondos_min, q.sections["money"], q.sections["stock"]) == ("08:15", 3, False, True)


def test_schedule_and_catch_up(tmp_path, monkeypatch):
    import asyncio

    from telegram.ext import Application

    from innobrief import bot

    monkeypatch.setenv("BRIEF_STATE_FILE", str(tmp_path / "s.json"))
    monkeypatch.setenv("TELEGRAM_CHAT_ID", "1")
    # Server comes back at 09:40 Athens time, today's brief not sent yet -> catch-up job.
    monkeypatch.setattr(core, "now", lambda: datetime(2026, 12, 3, 9, 40, tzinfo=core.TZ))

    async def go():
        app = Application.builder().token("1:x").build()
        bot.register(app)
        await app.job_queue.start()
        names = sorted(j.name for j in app.job_queue.jobs())
        daily = app.job_queue.get_jobs_by_name(bot.JOB)[0]
        await app.job_queue.stop()
        return names, daily

    names, daily = asyncio.run(go())
    assert names == [bot.JOB, bot.JOB + "-catchup"]
    nxt = daily.next_t.astimezone(core.TZ)
    assert (nxt.hour, nxt.minute) == (9, 0)

    # Already sent today -> no catch-up.
    core.save_state({"last_sent": "2026-12-03"})
    names, _ = asyncio.run(go())
    assert names == [bot.JOB]


def test_monday_is_weekly():
    from innobrief import bot

    assert bot._kind_for(datetime(2026, 12, 7)) == "weekly"
    assert bot._kind_for(datetime(2026, 12, 8)) == "daily"
