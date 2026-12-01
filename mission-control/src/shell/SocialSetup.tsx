import { useState } from "react";
import { Btn, useAction } from "../components/ui";
import { send, useApi } from "../lib/api";

/** Data dock section: connect the existing social posting bot so posts can be handed to it. */
export function SocialSetup() {
  const { data: s, reload } = useApi<{ connected: boolean; username: string | null }>("/social");
  const act = useAction();
  const [token, setToken] = useState("");
  const [chat, setChat] = useState("");
  if (!s) return null;
  return (
    <section>
      <h4 className="mb-2 font-pixel text-[9px] text-pink">🎬 POSTING BOT · INSTAGRAM & TIKTOK</h4>
      {!s.connected ? (
        <>
          <p className="mb-2 text-dim">
            Connect your existing <b className="text-ink">InnoMetrics posting bot</b> (the one you send videos to). Then any post in the Content Studio can be sent to it: it writes the caption, asks you to Approve in its chat,
            and posts to Instagram / TikTok from the cloud, even when this computer is off.
          </p>
          <p className="mb-2 text-[11px] text-dim">
            Use the same values as <code className="text-ink">TELEGRAM_BOT_TOKEN</code> and <code className="text-ink">TELEGRAM_CHAT_ID</code> in the “InnoMetrics social” environment settings (claude.ai/code → environment → Edit). They're saved only on this
            computer.
          </p>
          <div className="grid gap-2 sm:grid-cols-[2fr_1fr_auto]">
            <input className="input" placeholder="Posting bot token" value={token} onChange={(e) => setToken(e.target.value)} />
            <input className="input" placeholder="Chat id" inputMode="numeric" value={chat} onChange={(e) => setChat(e.target.value)} />
            <Btn
              color="#FF4FD8"
              solid
              disabled={!token || !chat}
              onClick={() =>
                act(
                  () => send<{ hasQueue: boolean }>("POST", "/social/connect", { token, chatId: chat }),
                  (r) => (r.hasQueue ? "Connected: the posting bot's queue was found" : "Connected (no queue yet: it is created with the first post)"),
                ).then((r) => r && (setToken(""), setChat(""), reload()))
              }
            >
              Connect
            </Btn>
          </div>
        </>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-2 border-2 border-pink/50 bg-pink/5 p-3">
          <span>
            <span className="font-pixel text-[8px] text-pink">CONNECTED ✓</span> Posts go to <b>@{s.username}</b>. Use <b>📤 Send to Instagram / TikTok</b> on any post in the Content Studio.
          </span>
          <span className="flex gap-2">
            <Btn color="#FF4FD8" onClick={() => act(() => send<{ updated: number }>("POST", "/social/sync"), (r) => `Checked the queue: ${r.updated} post(s) updated`)}>
              Check now
            </Btn>
            <Btn color="#9A93C9" onClick={() => confirm("Disconnect the posting bot?") && act(() => send("POST", "/social/disconnect"), "Disconnected").then(reload)}>
              Disconnect
            </Btn>
          </span>
        </div>
      )}
    </section>
  );
}
