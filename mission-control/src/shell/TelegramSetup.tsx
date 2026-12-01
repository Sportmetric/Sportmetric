import { useState } from "react";
import { Btn, useAction } from "../components/ui";
import { send, useApi } from "../lib/api";

interface Status {
  connected: boolean;
  username: string | null;
  paired: boolean;
  pairLink: string | null;
  lastError: string | null;
}

/** Data dock section: connect a Telegram bot so drafts arrive on your phone with Approve / Revise buttons. */
export function TelegramSetup() {
  const { data: s, reload } = useApi<Status>("/telegram", 4000);
  const act = useAction();
  const [token, setToken] = useState("");
  if (!s) return null;

  return (
    <section>
      <h4 className="mb-2 font-pixel text-[9px] text-teal">📱 TELEGRAM · APPROVE FROM YOUR PHONE</h4>
      {!s.connected && (
        <>
          <ol className="mb-3 list-decimal space-y-1 pl-5 text-dim">
            <li>
              In Telegram, open <b className="text-ink">@BotFather</b>, send <code className="text-ink">/newbot</code> and give it a name (e.g. <i>InnoMetrics Crew</i>).
            </li>
            <li>BotFather replies with a token like <code className="text-ink">123456789:ABC-DEF…</code>. Copy it and paste it here.</li>
          </ol>
          <div className="flex gap-2">
            <input className="input" placeholder="Paste the bot token" value={token} onChange={(e) => setToken(e.target.value)} />
            <Btn color="#3EF5C8" solid disabled={!token} onClick={() => act(() => send("POST", "/telegram/connect", { token }), "Bot connected").then(() => (setToken(""), reload()))}>
              Connect
            </Btn>
          </div>
          <p className="mt-1 text-[11px] text-dim">Use a new bot just for this (not the social-media bot). The token is saved only on this computer.</p>
        </>
      )}
      {s.connected && !s.paired && (
        <div className="border-2 border-teal/50 bg-teal/5 p-3">
          <p className="mb-2">
            Bot <b>@{s.username}</b> connected. Last step: open this link on your phone and tap <b>Start</b>:
          </p>
          {s.pairLink && (
            <a href={s.pairLink} target="_blank" rel="noreferrer" className="break-all font-bold text-teal underline">
              {s.pairLink}
            </a>
          )}
          <p className="mt-2 text-[11px] text-dim">The link contains a one-time code, so only you can pair with the bot.</p>
        </div>
      )}
      {s.paired && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-2 border-green/50 bg-green/5 p-3">
          <span>
            <span className="font-pixel text-[8px] text-green">PAIRED ✓</span> Drafts go to <b>@{s.username}</b>. Commands there: /status, /pending, /run.
          </span>
          <Btn color="#5CFF8A" onClick={() => act(() => send("POST", "/telegram/test"), "Test message sent")}>
            Send test
          </Btn>
        </div>
      )}
      {s.connected && (
        <button className="mt-2 font-pixel text-[8px] uppercase text-dim hover:text-red" onClick={() => confirm("Disconnect the Telegram bot?") && act(() => send("POST", "/telegram/disconnect"), "Disconnected").then(reload)}>
          disconnect
        </button>
      )}
      {s.lastError && <p className="mt-2 text-[11px] text-amber">Telegram: {s.lastError}</p>}
    </section>
  );
}
