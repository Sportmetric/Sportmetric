import { PixelArt } from "../components/PixelArt";
import type { ShellState } from "../shell/types";
import { CrewMember } from "./Crew";
import { ROOMS, type RoomDef } from "./rooms";
import * as S from "./sprites";

const HAIR = ["#3B2A20", "#E8C15A", "#1B1B2F", "#B4532A", "#6B4BB8"];

export function StationMap({ state, onOpen }: { state: ShellState | null; onOpen: (room: string, origin: { x: number; y: number }) => void }) {
  return (
    <div className="relative mx-auto w-full max-w-[1400px] px-2 pb-6 pt-4 sm:px-8">
      {/* hull: antenna + solar wings (decorative, hidden on phones) */}
      <div className="pointer-events-none absolute left-1/2 top-0 hidden h-6 w-1 -translate-x-1/2 bg-[#433A8A] sm:block">
        <div className="blink absolute -top-2 left-1/2 h-2 w-2 -translate-x-1/2 bg-pink shadow-[0_0_10px_#FF4FD8]" />
      </div>
      <SolarWing side="left" />
      <SolarWing side="right" />
      <div
        className="relative grid gap-2 border-[3px] border-[#433A8A] bg-[#0c0a2a]/80 p-2 sm:gap-3 sm:p-3"
        style={{ boxShadow: "0 0 0 4px #1a1450, 0 0 60px -10px #FF4FD866" }}
      >
        <div className="station-grid grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4" style={{ gridAutoRows: "minmax(150px, 1fr)" }}>
          {ROOMS.map((r, i) => (
            <Room key={r.id} room={r} state={state} hair={HAIR[i % HAIR.length]} onOpen={onOpen} />
          ))}
        </div>
      </div>
      <style>{`@media (min-width: 1024px){ ${ROOMS.map((r) => `.room.room-${r.id}{grid-column:${r.area.col} / span ${r.area.w};grid-row:${r.area.row} / span ${r.area.h};order:0}`).join("")} }`}</style>
    </div>
  );
}

function Room({ room, state, hair, onOpen }: { room: RoomDef; state: ShellState | null; hair: string; onOpen: (room: string, origin: { x: number; y: number }) => void }) {
  const agent = state?.crew.find((c) => c.id === room.agent);
  const mode = agent?.status === "working" ? "work" : agent?.status === "waiting" ? "wait" : "walk";
  const open = (e: React.MouseEvent | React.KeyboardEvent) => {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    onOpen(room.id, { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
  };
  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`Open ${room.name}`}
      onClick={open}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && open(e)}
      className={`room room-${room.id} ${room.mobileWide ? "col-span-2" : ""}`}
      style={{ "--c": room.color, order: room.mobileOrder, minHeight: 150 } as React.CSSProperties}
    >
      <div className="relative z-[4] p-2.5">
        <div className="font-pixel text-[10px] uppercase leading-snug sm:text-[11px]" style={{ color: room.color, textShadow: `0 0 8px ${room.color}` }}>
          {room.name}
        </div>
        <div className="mt-1 text-[11px] text-dim">{room.tagline}</div>
        {state && room.stat && (
          <div className="mt-1.5 inline-block border border-current bg-black/40 px-1.5 py-0.5 font-pixel text-[8px] sm:text-[9px]" style={{ color: room.color }}>
            {room.stat(state)}
          </div>
        )}
      </div>
      <div className="pointer-events-none absolute inset-0 hidden sm:block">{room.decor}</div>
      <div className="pointer-events-none absolute inset-0 sm:hidden">{room.decor && <MobileDecor room={room} />}</div>
      {agent && (
        <div className="pointer-events-none absolute inset-0">
          <CrewMember color={agent.color} hair={hair} mode={mode} from={mode === "walk" ? "10%" : "62%"} to="78%" dur={8 + (room.id.length % 5)} label={`${agent.name}: ${agent.status}`} />
        </div>
      )}
      {room.id === "approvals" && state && state.top.pendingApprovals > 0 && (
        <div className="blink absolute right-3 top-10 z-[4] font-pixel text-[22px] text-pink glow-text sm:text-[28px]">{state.top.pendingApprovals}</div>
      )}
      {room.id === "bar" && <div className="absolute right-3 top-3 z-[4] -rotate-6 border-2 border-red px-2 py-1 font-pixel text-[9px] text-red glow-text blink">SOON</div>}
      <div className="floor" />
    </div>
  );
}

/** Phones get a lighter decoration: one prop per room. */
function MobileDecor({ room }: { room: RoomDef }) {
  const sprite = { revenue: S.coins, treasury: S.rack, warehouse: S.shelf, partners: S.plant, approvals: S.crate("#FF4FD8"), content: S.camera, analytics: S.chartBoard(room.color, "#3EF5C8"), bar: S.glass("#FF4FD8") }[room.id];
  return sprite ? (
    <div className="absolute bottom-[18px] left-2">
      <PixelArt sprite={sprite} scale={3} />
    </div>
  ) : null;
}

function SolarWing({ side }: { side: "left" | "right" }) {
  return (
    <div className={`pointer-events-none absolute top-1/2 hidden -translate-y-1/2 xl:block ${side === "left" ? "-left-1" : "-right-1"}`}>
      <div className="grid grid-cols-2 gap-[3px]">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="h-7 w-3 border border-[#7AA8FF55] bg-[#1d2a6b]" />
        ))}
      </div>
    </div>
  );
}
