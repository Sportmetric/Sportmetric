"""python -m innobrief send [--week] [--dry-run]   one brief now (no listening, safe next to other bots)
python -m innobrief run                          the bot with /brief, /week, /settings and the 09:00 schedule
"""
from __future__ import annotations

import argparse
import json
import os
import sys

import httpx

from . import core


def send_once(kind: str, dry: bool) -> int:
    msg = core.build(kind)
    if dry:
        print(msg["text"])
        return 0
    payload = {"chat_id": os.environ["TELEGRAM_CHAT_ID"], "text": msg["text"], "parse_mode": "HTML",
               "disable_web_page_preview": True}
    if msg["buttons"]:
        payload["reply_markup"] = json.dumps({"inline_keyboard": msg["buttons"]})
    r = httpx.post(f"https://api.telegram.org/bot{os.environ['TELEGRAM_BOT_TOKEN']}/sendMessage", data=payload, timeout=30)
    ok = r.status_code == 200 and r.json().get("ok")
    print("sent" if ok else f"Telegram refused the message: {r.json().get('description', r.status_code)}")
    return 0 if ok else 1


def main() -> int:
    ap = argparse.ArgumentParser(prog="innobrief")
    sub = ap.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("send")
    s.add_argument("--week", action="store_true")
    s.add_argument("--dry-run", action="store_true", help="print instead of sending")
    sub.add_parser("run")
    a = ap.parse_args()
    if a.cmd == "send":
        return send_once("weekly" if a.week else "daily", a.dry_run)
    from .bot import run

    run()
    return 0


if __name__ == "__main__":
    sys.exit(main())
