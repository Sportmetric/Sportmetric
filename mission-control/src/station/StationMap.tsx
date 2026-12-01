import { useEffect, useState } from "react";
import type { ShellState } from "../shell/types";
import { CrewMember } from "./Crew";
import { ROOMS, type RoomDef } from "./rooms";

export function StationMap({ state, onOpen }: { state: ShellState | null; onOpen: (room: string, origin: { x: number; y: number }) => void }) {
  return (
    <div className="relative mx-auto w-full max-w-[1400px] px-2 pb-10 pt-6 sm:px-10">
      <Space />
      {/* antenna + dish */}
      <div className="pointer-events-none absolute left-1/2 top-0 z-[1] hidden h-7 w-1.5 -translate-x-1/2 bg-[#5A5AA8] sm:block">
        <div className="blink absolute -top-2 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-pink shadow-[0_0_14px_4px_#FF4FD8]" />
      </div>
      <SolarWing side="left" />
      <SolarWing side="right" />
      <div className="hull relative z-[1] p-2 sm:p-3">
        <div className="grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4" style={{ gridAutoRows: "minmax(190px, 1fr)" }}>
          {ROOMS.map((r) => (
            <Room key={r.id} room={r} state={state} onOpen={onOpen} />
          ))}
        </div>
      </div>
      <Thrusters />
      <style>{`@media (min-width: 1024px){ ${ROOMS.map((r) => `.room.room-${r.id}{grid-column:${r.area.col} / span ${r.area.w};grid-row:${r.area.row} / span ${r.area.h};order:0}`).join("")} }`}</style>
    </div>
  );
}

/** True on phone-sized screens, where the crew is drawn smaller. */
function useSmall() {
  const q = "(max-width: 639px)";
  const [small, setSmall] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const m = window.matchMedia(q);
    const on = () => setSmall(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return small;
}

function Room({ room, state, onOpen }: { room: RoomDef; state: ShellState | null; onOpen: (room: string, origin: { x: number; y: number }) => void }) {
  const agent = state?.crew.find((c) => c.id === room.agent);
  const small = useSmall();
  const mode = agent?.status === "working" ? "work" : agent?.status === "waiting" ? "wait" : "walk";
  const open = (e: React.MouseEvent | React.KeyboardEvent) => {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    onOpen(room.id, { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
  };
  const spot = mode === "work" && room.deskSpot ? room.deskSpot : mode === "walk" ? "8%" : room.deskSpot ?? "40%";
  const spotFinal = small ? (mode === "walk" ? "30%" : "58%") : spot;
  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`Open ${room.name}`}
      onClick={open}
      onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && open(e)}
      className={`room room-${room.id} ${room.mobileWide ? "col-span-2" : ""}`}
      style={{ "--c": room.color, order: room.mobileOrder } as React.CSSProperties}
    >
      {/* ceiling with lights */}
      <div className="ceiling">
        <span className="light" style={{ left: "22%" }} />
        <span className="light" style={{ left: "68%" }} />
      </div>
      <div className="pointer-events-none absolute inset-0 z-[1] hidden sm:block">{room.wall}</div>

      <div className="relative z-[6] p-2.5 pt-3.5">
        <div className="inline-block bg-[#0a0820cc] px-1.5 py-1">
          <div className="font-pixel text-[10px] uppercase leading-snug sm:text-[11px]" style={{ color: room.color, textShadow: `0 0 8px ${room.color}` }}>
            {room.name}
          </div>
          <div className="mt-0.5 text-[11px] text-dim">{room.tagline}</div>
        </div>
        {state && room.stat && (
          <div className="mt-1.5 block w-fit border border-current bg-black/60 px-1.5 py-0.5 font-pixel text-[8px] sm:text-[9px]" style={{ color: room.color }}>
            {room.stat(state)}
          </div>
        )}
      </div>

      <div className="pointer-events-none absolute inset-0 hidden sm:block">{room.floor}</div>
      <div className="pointer-events-none absolute bottom-[20px] left-2 z-[2] sm:hidden">{room.mobile}</div>

      {agent && (
        <div className="pointer-events-none absolute inset-0 z-[3]">
          <CrewMember
            who={agent.id}
            color={agent.color}
            mode={mode === "work" && !room.deskSpot ? "wait" : mode}
            from={spotFinal}
            to="72%"
            dur={9 + (room.id.length % 5)}
            label={`${agent.name}: ${agent.status}`}
            scale={small ? 2 : 3}
          />
        </div>
      )}
      {room.id === "approvals" && state && state.top.pendingApprovals > 0 && (
        <div className="absolute right-3 top-3 z-[6] text-right">
          <div className="font-pixel text-[26px] leading-none text-pink glow-text sm:text-[32px]">{state.top.pendingApprovals}</div>
          <div className="mt-1 font-pixel text-[7px] text-pink/80">FOR YOU</div>
        </div>
      )}
      {room.id === "bar" && <div className="absolute bottom-9 right-3 z-[6] sm:bottom-auto sm:top-3 -rotate-6 border-2 border-red bg-black/50 px-2 py-1 font-pixel text-[9px] text-red glow-text blink-slow">SOON</div>}
      <div className="floor" />
    </div>
  );
}

/** Nebula, a ringed planet and a moon behind the station. */
function Space() {
  return (
    <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
      <div className="absolute -left-40 top-10 h-[420px] w-[620px] rounded-full bg-[radial-gradient(closest-side,#FF4FD833,transparent)] blur-2xl" />
      <div className="absolute -right-40 bottom-0 h-[480px] w-[640px] rounded-full bg-[radial-gradient(closest-side,#3EF5C822,transparent)] blur-2xl" />
      <div className="planet absolute -bottom-16 right-[6%] hidden h-40 w-40 md:block" />
      <div className="absolute bottom-4 left-6 hidden h-10 w-10 rounded-full bg-[radial-gradient(circle_at_35%_35%,#E9E6FF,#7A75B8_60%,#2B2470)] opacity-70 md:block" />
    </div>
  );
}

function SolarWing({ side }: { side: "left" | "right" }) {
  return (
    <div className={`pointer-events-none absolute top-1/2 z-[1] hidden -translate-y-1/2 xl:flex ${side === "left" ? "-left-2 flex-row-reverse" : "-right-2"} items-center`}>
      <div className="h-2 w-4 bg-[#5A5AA8]" />
      <div className="grid grid-cols-2 gap-[3px] border-2 border-[#5A5AA8] bg-[#140a26] p-[3px]">
        {Array.from({ length: 10 }, (_, i) => (
          <div key={i} className="h-7 w-4 border border-[#7AA8FF66] bg-[linear-gradient(135deg,#2a4fb0,#152a6b)]" />
        ))}
      </div>
    </div>
  );
}

function Thrusters() {
  return (
    <div className="pointer-events-none relative z-0 mx-auto hidden w-[60%] justify-around sm:flex">
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex flex-col items-center">
          <div className="h-3 w-12 border-2 border-t-0 border-[#5A5AA8] bg-[#2E2766]" />
          <div className="thrust h-8 w-8" style={{ animationDelay: `${i * 0.13}s` }} />
        </div>
      ))}
    </div>
  );
}
