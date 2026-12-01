/**
 * Station layout. Each room = one dashboard. To move a room, change `area`
 * (column, row, width, height on a 4 × 3 grid). To redecorate, change `decor`.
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
  /** Phone layout: order on the page and whether the room is full width. */
  mobileOrder: number;
  mobileWide?: boolean;
  stat?: (s: ShellState) => string;
  decor: ReactNode;
}

const at = (left: string, bottom: number, node: ReactNode, extra = "") => (
  <div className={`absolute ${extra}`} style={{ left, bottom }}>
    {node}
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
    stat: (s) => `${fmtCompact(s.top.revenue)} this month`,
    decor: (
      <>
        {at("6%", 18, <PixelArt sprite={S.chartBoard(C.amber, C.pink)} scale={4} />)}
        {at("38%", 18, <PixelArt sprite={S.coins} scale={4} />)}
        {at("44%", 18, <PixelArt sprite={S.coins} scale={3} />)}
        {at("58%", 18, <PixelArt sprite={S.desk(C.amber)} scale={4} />)}
        {at("84%", 18, <PixelArt sprite={S.plant} scale={4} />)}
        {at("72%", 60, <PixelArt sprite={S.bot(C.amber)} scale={3} />, "float")}
      </>
    ),
  },
  {
    id: "treasury",
    mobileOrder: 3,
    name: "Treasury",
    tagline: "Spend, profit, margins",
    color: C.green,
    area: { col: 3, row: 1, w: 1, h: 1 },
    agent: "treasurer",
    stat: (s) => `${fmtCompact(s.top.spend)} spent`,
    decor: (
      <>
        {at("8%", 18, <PixelArt sprite={S.rack} scale={4} />)}
        {at("40%", 18, <PixelArt sprite={S.desk(C.green)} scale={4} />)}
        {at("78%", 18, <PixelArt sprite={S.coins} scale={4} />)}
      </>
    ),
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
    decor: (
      <>
        {at("6%", 18, <PixelArt sprite={S.shelf} scale={4} />)}
        {at("6%", 120, <PixelArt sprite={S.shelf} scale={4} />)}
        {at("58%", 18, <PixelArt sprite={S.crate()} scale={4} />)}
        {at("58%", 50, <PixelArt sprite={S.crate("#B07A40")} scale={4} />)}
        {at("76%", 18, <PixelArt sprite={S.crate()} scale={4} />)}
        {at("64%", 150, <PixelArt sprite={S.lamp} scale={4} />)}
      </>
    ),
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
    decor: (
      <>
        {at("8%", 18, <PixelArt sprite={S.plant} scale={4} />)}
        {at("36%", 18, <PixelArt sprite={S.desk(C.pink)} scale={4} />)}
        {at("74%", 70, <PixelArt sprite={S.window_} scale={4} />)}
      </>
    ),
  },
  {
    id: "approvals",
    mobileOrder: 2,
    mobileWide: true,
    name: "Factory / Approvals",
    tagline: "Waiting for your OK",
    color: C.magenta,
    area: { col: 2, row: 2, w: 2, h: 1 },
    stat: (s) => (s.top.pendingApprovals ? `${s.top.pendingApprovals} waiting` : "Queue empty"),
    decor: (
      <>
        {at("4%", 18, <PixelArt sprite={S.conveyor} scale={5} />)}
        {at("10%", 38, <PixelArt sprite={S.crate("#FF4FD8")} scale={3} />, "bob")}
        {at("22%", 38, <PixelArt sprite={S.crate("#B98BFF")} scale={3} />)}
        {at("34%", 38, <PixelArt sprite={S.crate("#FF4FD8")} scale={3} />, "bob")}
        {at("48%", 70, <PixelArt sprite={S.stamp} scale={4} />, "bob")}
        {at("66%", 18, <PixelArt sprite={S.desk(C.magenta)} scale={4} />)}
        {at("88%", 18, <PixelArt sprite={S.bot(C.magenta)} scale={3} />)}
      </>
    ),
  },
  {
    id: "content",
    mobileOrder: 6,
    name: "Content Studio",
    tagline: "Instagram & TikTok",
    color: "#B98BFF",
    area: { col: 1, row: 3, w: 2, h: 1 },
    agent: "storyteller",
    stat: () => config.company.instagram,
    decor: (
      <>
        {at("6%", 18, <PixelArt sprite={S.camera} scale={4} />)}
        {at("22%", 18, <PixelArt sprite={S.lamp} scale={5} />)}
        {at("62%", 18, <PixelArt sprite={S.desk("#B98BFF")} scale={4} />)}
        {at("86%", 18, <PixelArt sprite={S.plant} scale={4} />)}
      </>
    ),
  },
  {
    id: "analytics",
    mobileOrder: 7,
    name: "Analytics",
    tagline: "Growth & best sellers",
    color: C.blue,
    area: { col: 3, row: 3, w: 1, h: 1 },
    agent: "analyst",
    stat: (s) => `${fmtCompact(s.top.netProfit)} net profit`,
    decor: (
      <>
        {at("8%", 18, <PixelArt sprite={S.chartBoard(C.blue, C.teal)} scale={4} />)}
        {at("56%", 18, <PixelArt sprite={S.desk(C.blue)} scale={4} />)}
      </>
    ),
  },
  {
    id: "bar",
    mobileOrder: 8,
    name: "Chill / Bar",
    tagline: "Coming soon",
    color: C.red,
    area: { col: 4, row: 3, w: 1, h: 1 },
    decor: (
      <>
        {at("8%", 18, <PixelArt sprite={S.bar} scale={4} />)}
        {at("20%", 42, <PixelArt sprite={S.glass(C.pink)} scale={4} />)}
        {at("44%", 42, <PixelArt sprite={S.glass(C.teal)} scale={4} />)}
        {at("70%", 18, <PixelArt sprite={S.bot(C.red)} scale={3} />, "bob")}
      </>
    ),
  },
];

export const roomById = (id: string) => ROOMS.find((r) => r.id === id);
