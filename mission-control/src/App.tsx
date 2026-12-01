import { useEffect, useState, type ComponentType } from "react";
import { ToastProvider } from "./components/ui";
import { useApi } from "./lib/api";
import { go, useRoute } from "./lib/router";
import { DataDock } from "./shell/DataDock";
import { Sidebar } from "./shell/Sidebar";
import { TopBar } from "./shell/TopBar";
import type { ShellState } from "./shell/types";
import { StationMap } from "./station/StationMap";
import { roomById } from "./station/rooms";
import { RevenueBay } from "./rooms/RevenueBay";
import { Treasury } from "./rooms/Treasury";
import { Warehouse } from "./rooms/Warehouse";
import { PartnerLounge } from "./rooms/PartnerLounge";
import { ContentStudio } from "./rooms/ContentStudio";
import { Approvals } from "./rooms/Approvals";
import { Analytics } from "./rooms/Analytics";
import { ChillBar } from "./rooms/ChillBar";
import { Gallery } from "./rooms/Gallery";

/** Room id (see station/rooms.tsx) → dashboard component. */
const ROOM_VIEWS: Record<string, ComponentType<{ state: ShellState | null }>> = {
  revenue: RevenueBay,
  treasury: Treasury,
  warehouse: Warehouse,
  partners: PartnerLounge,
  content: ContentStudio,
  approvals: Approvals,
  analytics: Analytics,
  bar: ChillBar,
};

export default function App() {
  const route = useRoute();
  const { data: state, error } = useApi<ShellState>("/state", 15_000);
  const [drawer, setDrawer] = useState(false);
  const [dock, setDock] = useState(false);
  const [origin, setOrigin] = useState<{ x: number; y: number } | null>(null);
  const room = roomById(route);
  const View = room ? ROOM_VIEWS[room.id] : null;

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [route]);

  return (
    <ToastProvider>
      <div className="stars" />
      <div className="relative z-[1] flex min-h-full flex-col">
        <TopBar state={state} onMenu={() => setDrawer(true)} onDock={() => setDock(true)} />
        {error && !state && (
          <div className="m-4 border-2 border-red p-3 text-[12px] text-red">
            Can't reach the Mission Control server ({error}). Is <code>npm run dev</code> running?
          </div>
        )}
        <div className="flex flex-1">
          <aside className="sticky top-[118px] hidden h-[calc(100vh-118px)] w-[280px] shrink-0 border-r-2 border-pink/25 bg-[#0A0E2E]/70 lg:block">
            <Sidebar state={state} />
          </aside>
          <main className="min-w-0 flex-1">
            {route === "gallery" ? (
              <div className="px-3 pb-10 pt-3 sm:px-6">
                <Gallery />
              </div>
            ) : View && room ? (
              <div key={room.id} className="zoom-in px-3 pb-10 pt-3 sm:px-6" style={{ transformOrigin: origin ? `${origin.x}px ${origin.y}px` : "50% 30%" }}>
                <div className="mb-4 flex flex-wrap items-center gap-3">
                  <button onClick={() => go("")} className="btn" style={{ "--c": room.color } as React.CSSProperties}>
                    ◀ Station
                  </button>
                  <h1 className="font-wide text-[18px] font-black sm:text-[24px]" style={{ color: room.color, textShadow: `0 0 14px ${room.color}` }}>
                    {room.name}
                  </h1>
                  <span className="text-[12px] text-dim">{room.tagline}</span>
                </div>
                <View state={state} />
              </div>
            ) : (
              <div className="fade-in">
                <StationMap
                  state={state}
                  onOpen={(id, o) => {
                    setOrigin(o);
                    go(id);
                  }}
                />
                <p className="pb-6 text-center font-pixel text-[8px] text-dim">CLICK A ROOM TO OPEN ITS DASHBOARD</p>
              </div>
            )}
          </main>
        </div>
      </div>

      {drawer && (
        <div className="fixed inset-0 z-40 bg-black/60 lg:hidden" onClick={() => setDrawer(false)}>
          <aside className="fade-in h-full w-[86vw] max-w-[320px] border-r-2 border-pink/40 bg-[#0A0E2E]" onClick={(e) => e.stopPropagation()}>
            <Sidebar state={state} onNavigate={() => setDrawer(false)} />
          </aside>
        </div>
      )}
      <DataDock open={dock} onClose={() => setDock(false)} state={state} />
    </ToastProvider>
  );
}
