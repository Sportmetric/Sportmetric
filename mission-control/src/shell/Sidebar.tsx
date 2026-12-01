import { PixelArt } from "../components/PixelArt";
import { crewSprite } from "../station/sprites";
import { timeUntil } from "../lib/format";
import { go } from "../lib/router";
import { send } from "../lib/api";
import { useAction } from "../components/ui";
import type { ShellState } from "./types";

const STATUS = { working: "#3EF5C8", waiting: "#FFB347", idle: "#9A93C9" } as const;
const URGENCY = { red: "#FF5470", amber: "#FFB347", blue: "#7AA8FF" } as const;

export function Sidebar({ state, onNavigate }: { state: ShellState | null; onNavigate?: () => void }) {
  const act = useAction();
  const nav = (room: string) => {
    go(room);
    onNavigate?.();
  };
  return (
    <div className="flex h-full flex-col gap-4 overflow-y-auto p-3">
      <section>
        <h2 className="mb-2 flex items-center justify-between font-pixel text-[11px] text-teal glow-text">
          CREW <span className="text-[8px] text-dim">{state?.crew.length ?? 0} aboard</span>
        </h2>
        <ul className="space-y-2">
          {state?.crew.map((c) => (
            <li key={c.id} className="group border-2 bg-black/25 p-2" style={{ borderColor: `${c.color}66` }}>
              <div className="flex items-center gap-2">
                <button onClick={() => nav(c.room)} className="shrink-0" title={`Go to ${c.name}'s room`}>
                  <PixelArt sprite={crewSprite(c.color)[0]} scale={2} />
                </button>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-pixel text-[9px]" style={{ color: c.color }}>
                      {c.name}
                    </span>
                    <span className="flex items-center gap-1 font-pixel text-[7.5px] uppercase" style={{ color: STATUS[c.status] }}>
                      <span className={`h-1.5 w-1.5 ${c.status === "working" ? "blink" : ""}`} style={{ background: STATUS[c.status] }} />
                      {c.status}
                    </span>
                  </div>
                  <div className="truncate text-[11px] text-dim" title={c.role}>
                    {c.role}
                  </div>
                  <div className="mt-0.5 flex items-center justify-between text-[10.5px]">
                    <span className="text-dim">
                      next: <span className="text-ink">{timeUntil(c.nextRun)}</span>
                    </span>
                    <button
                      className="font-pixel text-[7.5px] uppercase text-teal opacity-70 hover:opacity-100"
                      onClick={() => act(() => send("POST", `/agents/${c.id}/run`), (r: any) => `${c.name}: ${r.message}`)}
                      title="Run this agent now"
                    >
                      ▶ run
                    </button>
                  </div>
                  {c.pending > 0 && (
                    <button onClick={() => nav("approvals")} className="mt-1 font-pixel text-[7.5px] text-amber">
                      {c.pending} draft{c.pending > 1 ? "s" : ""} waiting →
                    </button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="border-2 border-red/50 bg-red/5 p-2" style={{ boxShadow: "0 0 16px -6px #FF5470" }}>
        <h2 className="mb-2 flex items-center justify-between font-pixel text-[11px] text-red glow-text">
          ATTENTION <span className="text-[8px] text-dim">{state?.attention.length ?? 0}</span>
        </h2>
        {state && state.attention.length === 0 && <p className="py-2 text-center font-pixel text-[8px] text-dim">ALL CLEAR ✓</p>}
        <ul className="space-y-1.5">
          {state?.attention.map((a) => (
            <li key={a.id}>
              <button onClick={() => nav(a.room)} className="block w-full border-l-4 bg-black/25 px-2 py-1.5 text-left hover:bg-white/5" style={{ borderColor: URGENCY[a.urgency] }}>
                <div className="text-[12px] leading-snug text-ink">{a.title}</div>
                <div className="text-[10.5px] text-dim">{a.detail}</div>
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-2 flex gap-3 font-pixel text-[7px] text-dim">
          <span className="text-red">■ urgent</span>
          <span className="text-amber">■ today</span>
          <span className="text-blue">■ FYI</span>
        </div>
      </section>
    </div>
  );
}
