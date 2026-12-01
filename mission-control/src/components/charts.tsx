import type { ReactNode } from "react";
import { ResponsiveContainer } from "recharts";

/** Shared chart styling so every room's charts look the same. */
export const axis = { stroke: "#9A93C9", fontSize: 10, fontFamily: "Space Mono", tickLine: false, axisLine: { stroke: "#9A93C944" } } as const;
export const grid = { stroke: "#ffffff10", vertical: false } as const;
export const tooltip = {
  contentStyle: { background: "#140B3A", border: "2px solid #FF4FD8", borderRadius: 0, fontFamily: "Space Mono", fontSize: 12 },
  labelStyle: { color: "#E9E6FF" },
  cursor: { fill: "#ffffff0c" },
} as const;

export const ChartBox = ({ height = 260, children }: { height?: number; children: ReactNode }) => (
  <div style={{ height }} className="w-full">
    <ResponsiveContainer>{children as any}</ResponsiveContainer>
  </div>
);
