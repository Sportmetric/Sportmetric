import logo from "../assets/im-mark.jpg";
import { fmtEur0 } from "../lib/format";
import { go } from "../lib/router";
import type { ShellState } from "./types";

export function TopBar({ state, onMenu, onDock }: { state: ShellState | null; onMenu: () => void; onDock: () => void }) {
  const t = state?.top;
  const stats: { label: string; value: string; color: string; room: string; alert?: boolean }[] = t
    ? [
        { label: "Revenue (month)", value: fmtEur0(t.revenue), color: "#FFB347", room: "revenue" },
        { label: "Spend (month)", value: fmtEur0(t.spend), color: "#FF4FD8", room: "treasury" },
        { label: "Net profit", value: fmtEur0(t.netProfit), color: t.netProfit >= 0 ? "#5CFF8A" : "#FF5470", room: "treasury" },
        { label: "Orders today", value: String(t.ordersToday), color: "#3EF5C8", room: "revenue" },
        { label: "Low stock", value: String(t.lowStock), color: t.lowStock ? "#FF5470" : "#3EF5C8", room: "warehouse", alert: t.lowStock > 0 },
        { label: "Approvals", value: String(t.pendingApprovals), color: t.pendingApprovals ? "#FFB347" : "#3EF5C8", room: "approvals", alert: t.pendingApprovals > 0 },
        { label: "Follow-ups due", value: String(t.followUpsToday), color: t.followUpsToday ? "#FF4FD8" : "#3EF5C8", room: "partners", alert: t.followUpsToday > 0 },
      ]
    : [];
  return (
    <header className="sticky top-0 z-30 border-b-2 border-pink/40 bg-[#0A0E2E]/90 backdrop-blur" style={{ boxShadow: "0 0 24px -6px #FF4FD8" }}>
      <div className="flex items-center gap-3 px-3 py-2 sm:px-4">
        <button onClick={onMenu} className="font-pixel text-[14px] text-teal lg:hidden" aria-label="Open crew panel">
          ☰
        </button>
        <button onClick={() => go("")} className="flex shrink-0 items-center gap-2.5" aria-label="Back to station map">
          <img src={logo} alt="" className="h-9 w-9 border-2 border-pink/60 object-cover" style={{ boxShadow: "0 0 12px #FF4FD8" }} />
          <span className="text-left leading-tight">
            <span className="block font-wide text-[13px] font-black tracking-[0.2em] text-ink sm:text-[15px]">INNOMETRICS</span>
            <span className="block font-pixel text-[7.5px] text-pink glow-text sm:text-[8.5px]">· MISSION CONTROL ·</span>
          </span>
        </button>
        <div className="ml-auto flex items-center gap-2">
          {state && state.demoRows > 0 && (
            <button onClick={onDock} className="hidden border border-amber/70 px-1.5 py-0.5 font-pixel text-[8px] text-amber sm:block" title="Demo data is loaded. Open the Data dock to clear it.">
              DEMO DATA
            </button>
          )}
          <button onClick={onDock} className="btn" style={{ "--c": "#7AA8FF" } as React.CSSProperties} title="Import CSV, clear demo data, integrations">
            ⛁ <span className="hidden sm:inline">Data dock</span>
          </button>
        </div>
      </div>
      <div className="flex gap-1.5 overflow-x-auto px-3 pb-2 sm:px-4 lg:grid lg:grid-cols-7 lg:overflow-visible">
        {stats.length === 0 && <div className="h-[42px] font-pixel text-[9px] text-dim blink">CONNECTING…</div>}
        {stats.map((s) => (
          <button
            key={s.label}
            onClick={() => go(s.room)}
            className="min-w-[118px] shrink-0 px-2 py-1 text-left transition hover:brightness-125"
            style={{ border: `2px solid ${s.color}`, background: `${s.color}14`, boxShadow: `inset 0 0 10px -4px ${s.color}` }}
          >
            <div className="font-pixel text-[7.5px] uppercase" style={{ color: s.color }}>
              {s.label}
              {s.alert && <span className="blink ml-1">●</span>}
            </div>
            <div className="font-wide text-[14px] font-bold text-ink sm:text-[15px]">{s.value}</div>
          </button>
        ))}
      </div>
    </header>
  );
}
