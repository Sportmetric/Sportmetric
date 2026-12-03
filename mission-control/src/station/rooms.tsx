/**
 * Station layout. Each room = one dashboard. To move a room, change `area`
 * (column, row, width, height on a 4 × 3 grid). To redecorate, change `wall` / `floor`.
 * To add a room: add an entry here and a component in src/rooms/ (see src/App.tsx).
 */
import type { ReactNode } from "react";
import { config } from "../../mission.config";
import { PixelArt } from "../components/PixelArt";
import { fmtCompact } from "../lib/format";
import type { ShellState } from "../shell/types";
import * as S from "./sprites";

const C = config.colors;

export interface RoomDef {
  id: string;
  name: string;
  tagline: string;
  color: string;
  area: { col: number; row: number; w: number; h: number };
  agent?: string;
  /** Where the agent stands when working at its desk (left %). */
  deskSpot?: string;
  /** Phone layout: order on the page and whether the room is full width. */
  mobileOrder: number;
  mobileWide?: boolean;
  stat?: (s: ShellState) => string;
  /** Things on the back wall (positioned from the top). */
  wall?: ReactNode;
  /** Furniture on the floor (positioned from the floor). */
  floor: ReactNode;
  /** The one prop shown on phones. */
  mobile?: ReactNode;
}

/** Place on the floor: `left` %, `z` for depth (behind/in front of the crew). */
const on = (left: string, node: ReactNode, opts: { z?: number; up?: number; cls?: string } = {}) => (
  <div className={`absolute ${opts.cls ?? ""}`} style={{ left, bottom: 20 + (opts.up ?? 0), zIndex: opts.z ?? 2 }}>
    {node}
  </div>
);
/** Hang on the wall: `right` or `left` %, `top` px. */
const hang = (pos: { left?: string; right?: string }, top: number, node: ReactNode, cls = "") => (
  <div className={`absolute ${cls}`} style={{ ...pos, top }}>
    {node}
  </div>
);

/** Floating hologram chart above the analytics table. */
const Hologram = ({ color }: { color: string }) => (
  <div className="holo absolute bottom-[34px] left-1/2 flex h-[54px] w-[70px] -translate-x-1/2 items-end gap-[4px] px-[6px]" style={{ "--c": color } as React.CSSProperties}>
    {[40, 65, 50, 85, 70, 100].map((h, i) => (
      <div key={i} className="flex-1" style={{ height: `${h}%`, background: color, animationDelay: `${i * 0.15}s` }} />
    ))}
  </div>
);

/** Boxes riding the conveyor belt. */
const Belt = () => (
  <div className="absolute bottom-[34px] left-[3%] h-[34px] w-[56%] overflow-hidden">
    {[0, 1, 2].map((i) => (
      <div key={i} className="belt-box absolute bottom-0" style={{ animationDelay: `${i * -2.4}s` }}>
        <PixelArt sprite={S.crate(i === 1 ? "#B98BFF" : "#FF4FD8")} scale={3} />
      </div>
    ))}
  </div>
);

/** Neon sign on the wall. */
const Neon = ({ text, color }: { text: string; color: string }) => (
  <div className="neon-sign font-pixel text-[11px]" style={{ color, borderColor: color }}>
    {text}
  </div>
);

export const ROOMS: RoomDef[] = [
  {
    id: "revenue",
    mobileOrder: 1,
    mobileWide: true,
    name: "Revenue Bay",
    tagline: "All income streams",
    color: C.amber,
    area: { col: 1, row: 1, w: 2, h: 1 },
    agent: "prospector",
    deskSpot: "45%",
    stat: (s) => `${fmtCompact(s.top.revenue)} this month`,
    wall: (
      <>
        {hang({ right: "4%" }, 30, <PixelArt sprite={S.chartBoard(C.amber, C.pink)} scale={4} />)}
        {hang({ right: "42%" }, 40, <Neon text="€ € €" color={C.amber} />, "hidden xl:block")}
      </>
    ),
    floor: (
      <>
        {on("3%", <PixelArt sprite={S.safe} scale={4} />)}
        {on("19%", <PixelArt sprite={S.coins} scale={3} />)}
        {on("26%", <PixelArt sprite={S.moneyBag} scale={3} />)}
        {on("55%", <PixelArt sprite={S.desk(C.amber)} scale={3} />)}
        {on("82%", <PixelArt sprite={S.plant} scale={3} />)}
        {on("34%", <PixelArt sprite={S.bot(C.amber)} scale={3} />, { up: 46, cls: "float" })}
      </>
    ),
    mobile: <PixelArt sprite={S.safe} scale={3} />,
  },
  {
    id: "treasury",
    mobileOrder: 3,
    name: "Treasury",
    tagline: "Spend, profit, margins",
    color: C.green,
    area: { col: 3, row: 1, w: 1, h: 1 },
    agent: "treasurer",
    deskSpot: "34%",
    stat: (s) => `${fmtCompact(s.top.spend)} spent`,
    wall: hang({ right: "6%" }, 64, <PixelArt sprite={S.window_} scale={3} />, "hidden sm:block"),
    floor: (
      <>
        {on("4%", <PixelArt sprite={S.rack} scale={3} />)}
        {on("52%", <PixelArt sprite={S.desk(C.green)} scale={3} />)}
        {on("84%", <PixelArt sprite={S.moneyBag} scale={3} />)}
      </>
    ),
    mobile: <PixelArt sprite={S.rack} scale={2} />,
  },
  {
    id: "warehouse",
    mobileOrder: 4,
    name: "Warehouse",
    tagline: "Stock per SKU",
    color: C.teal,
    area: { col: 4, row: 1, w: 1, h: 2 },
    agent: "quartermaster",
    stat: (s) => (s.top.lowStock ? `${s.top.lowStock} low on stock` : "Stock OK"),
    wall: (
      <>
        {hang({ left: "6%" }, 96, <PixelArt sprite={S.shelf} scale={3} />, "hidden lg:block")}
        {hang({ right: "8%" }, 110, <PixelArt sprite={S.lamp} scale={3} />, "hidden lg:block")}
      </>
    ),
    floor: (
      <>
        {on("4%", <PixelArt sprite={S.shelf} scale={3} />)}
        {on("62%", <PixelArt sprite={S.pallet} scale={3} />)}
        {on("64%", <PixelArt sprite={S.crate()} scale={3} />, { up: 18 })}
        {on("64%", <PixelArt sprite={S.crate("#B07A40")} scale={3} />, { up: 48, cls: "hidden lg:block" })}
        {on("80%", <PixelArt sprite={S.crate("#3EF5C8")} scale={3} />, { up: 18 })}
      </>
    ),
    mobile: <PixelArt sprite={S.shelf} scale={2} />,
  },
  {
    id: "partners",
    mobileOrder: 5,
    name: "Partner Lounge",
    tagline: "Retailers, clients, press",
    color: C.pink,
    area: { col: 1, row: 2, w: 1, h: 1 },
    agent: "diplomat",
    stat: (s) => (s.top.followUpsToday ? `${s.top.followUpsToday} follow-ups due` : "No follow-ups due"),
    wall: hang({ right: "6%" }, 66, <PixelArt sprite={S.pinBoard} scale={3} />, "hidden sm:block"),
    floor: (
      <>
        {on("3%", <PixelArt sprite={S.plant} scale={3} />)}
        {on("24%", <PixelArt sprite={S.sofa("#C23AA8")} scale={3} />, { z: 1 })}
        {on("60%", <PixelArt sprite={S.coffeeTable} scale={3} />, { z: 4 })}
      </>
    ),
    mobile: <PixelArt sprite={S.plant} scale={3} />,
  },
  {
    id: "approvals",
    mobileOrder: 2,
    mobileWide: true,
    name: "Factory / Approvals",
    tagline: "Waiting for your OK",
    color: C.magenta,
    area: { col: 2, row: 2, w: 2, h: 1 },
    floor: (
      <>
        {on("3%", <PixelArt sprite={S.conveyor} scale={4} />, { z: 1 })}
        <Belt />
        {on("40%", <PixelArt sprite={S.stampPress} scale={3} />, { up: 30, cls: "press" })}
        {on("68%", <PixelArt sprite={S.desk(C.magenta)} scale={3} />)}
        {on("88%", <PixelArt sprite={S.bot(C.magenta)} scale={3} />)}
      </>
    ),
    mobile: <PixelArt sprite={S.crate("#FF4FD8")} scale={3} />,
  },
  {
    id: "content",
    mobileOrder: 6,
    mobileWide: false,
    name: "Content Studio",
    tagline: "Instagram & TikTok",
    color: "#B98BFF",
    area: { col: 1, row: 3, w: 2, h: 1 },
    agent: "storyteller",
    stat: () => config.company.instagram,
    wall: hang({ right: "4%" }, 40, <Neon text="● REC" color={C.red} />, "hidden lg:block blink-slow"),
    floor: (
      <>
        {on("24%", <PixelArt sprite={S.greenScreen} scale={4} />, { z: 1 })}
        {on("4%", <PixelArt sprite={S.ringLight} scale={3} />)}
        {on("58%", <PixelArt sprite={S.camera} scale={3} />)}
        {on("74%", <PixelArt sprite={S.desk("#B98BFF")} scale={3} />)}
      </>
    ),
    mobile: <PixelArt sprite={S.camera} scale={3} />,
  },
  {
    id: "analytics",
    mobileOrder: 7,
    name: "Analytics",
    tagline: "Growth & best sellers",
    color: C.blue,
    area: { col: 3, row: 3, w: 1, h: 1 },
    agent: "analyst",
    deskSpot: "16%",
    stat: (s) => `${fmtCompact(s.top.netProfit)} net profit`,
    floor: (
      <>
        {on(
          "50%",
          <div className="relative">
            <Hologram color={C.teal} />
            <PixelArt sprite={S.holoTable} scale={3} />
          </div>,
        )}
      </>
    ),
    mobile: <PixelArt sprite={S.chartBoard(C.blue, C.teal)} scale={2} />,
  },
  {
    id: "bar",
    mobileOrder: 8,
    name: "Chill / Bar",
    tagline: "Coming soon",
    color: C.red,
    area: { col: 4, row: 3, w: 1, h: 1 },
    wall: hang({ left: "8%" }, 64, <PixelArt sprite={S.bottles} scale={3} />, "hidden sm:block"),
    floor: (
      <>
        {on("26%", <PixelArt sprite={S.bot(C.red)} scale={3} />, { up: 0, z: 1, cls: "bob" })}
        {on("4%", <PixelArt sprite={S.barCounter} scale={3} />, { z: 3 })}
        {on("12%", <PixelArt sprite={S.glass(C.pink)} scale={3} />, { up: 24, z: 4 })}
        {on("36%", <PixelArt sprite={S.glass(C.teal)} scale={3} />, { up: 24, z: 4 })}
        {on("10%", <PixelArt sprite={S.stool} scale={3} />, { z: 5 })}
        {on("40%", <PixelArt sprite={S.stool} scale={3} />, { z: 5 })}
      </>
    ),
    mobile: <PixelArt sprite={S.glass(C.pink)} scale={3} />,
  },
];

export const roomById = (id: string) => ROOMS.find((r) => r.id === id);
