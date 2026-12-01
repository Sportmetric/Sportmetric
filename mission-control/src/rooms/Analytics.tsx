import { Bar, BarChart, CartesianGrid, Cell, ComposedChart, Line, Pie, PieChart, Tooltip, XAxis, YAxis } from "recharts";
import { ChartBox, axis, grid, tooltip } from "../components/charts";
import { Empty, Panel, StatCard } from "../components/ui";
import { useApi } from "../lib/api";
import { fmtEur, fmtEur0, fmtPct, fmtSignedPct, monthLabel, timeAgo } from "../lib/format";
import { go } from "../lib/router";
import type { ShellState } from "../shell/types";

interface Month {
  month: string;
  revenue: number;
  orders: number;
  units: number;
  netProfit: number;
  aov: number;
  growth: number | null;
}
interface AnalyticsData {
  months: Month[];
  channelMix: { id: string; label: string; color: string; revenue: number; orders: number; aov: number }[];
  best: { productId: string; name: string; units: number; revenue: number; profit: number; margin: number | null }[];
  summary: { body: string; createdAt: string; status: string } | null;
}

export function Analytics(_: { state: ShellState | null }) {
  const { data } = useApi<AnalyticsData>("/analytics");
  if (!data) return <Empty>Loading…</Empty>;
  // The current month is still running, so growth compares the last two full months.
  const full = data.months.slice(0, -1);
  const last = full[full.length - 1];
  const prev = full[full.length - 2];
  const mixTotal = data.channelMix.reduce((s, c) => s + c.revenue, 0);
  const ordersMix = data.channelMix.reduce((s, c) => s + c.orders, 0);
  // Skip the empty months before the first sale so the chart starts where the business does.
  const firstSale = Math.max(0, data.months.findIndex((m) => m.orders > 0));
  const chart = data.months.slice(firstSale).map((m) => ({ ...m, label: monthLabel(m.month, true) }));
  const top = data.best[0];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-4">
        <StatCard label={`Growth · ${monthLabel(last.month)} vs ${monthLabel(prev.month)}`} value={fmtSignedPct(last.growth)} sub={`${fmtEur0(last.revenue)} vs ${fmtEur0(prev.revenue)}`} color={(last.growth ?? 0) >= 0 ? "green" : "red"} />
        <StatCard label="Avg order value · 90d" value={fmtEur(ordersMix ? mixTotal / ordersMix : null)} sub={`${ordersMix} orders`} color="amber" />
        <StatCard label="Best seller · 90d" value={top ? top.name.split(" · ")[0] : "—"} sub={top ? `${top.units} units · ${fmtEur0(top.revenue)}` : ""} color="pink" />
        <StatCard label="Revenue · 90d" value={fmtEur0(mixTotal)} sub={`top channel: ${[...data.channelMix].sort((a, b) => b.revenue - a.revenue)[0]?.label ?? "—"}`} color="blue" />
      </div>

      {data.summary && (
        <Panel
          title="Analyst's weekly summary"
          color="#7AA8FF"
          right={
            <button className="font-pixel text-[8px] uppercase text-blue" onClick={() => go("approvals")}>
              {data.summary.status === "pending" ? "waiting in approvals →" : `written ${timeAgo(data.summary.createdAt)}`}
            </button>
          }
        >
          <pre className="whitespace-pre-wrap font-mono text-[12.5px] leading-relaxed">{data.summary.body}</pre>
        </Panel>
      )}

      <div className="grid gap-4 2xl:grid-cols-[3fr_2fr]">
        <Panel title="Month over month · revenue, growth & AOV" color="#7AA8FF">
          <ChartBox height={280}>
            <ComposedChart data={chart} margin={{ left: -6, right: 0, top: 6 }}>
              <CartesianGrid {...grid} />
              <XAxis dataKey="label" {...axis} />
              <YAxis yAxisId="l" {...axis} width={56} tickFormatter={(v) => (v >= 1000 ? `€${(v / 1000).toFixed(0)}k` : `€${v}`)} />
              <YAxis yAxisId="r" orientation="right" {...axis} width={44} tickFormatter={(v) => `€${v}`} />
              <Tooltip {...tooltip} formatter={(v: number, n: string) => [n === "aov" ? fmtEur(v) : fmtEur0(v), n === "aov" ? "Avg order" : n === "revenue" ? "Revenue" : "Net profit"]} />
              <Bar yAxisId="l" dataKey="revenue" fill="#7AA8FF" isAnimationActive={false} />
              <Bar yAxisId="l" dataKey="netProfit" fill="#5CFF8A" isAnimationActive={false} />
              <Line yAxisId="r" dataKey="aov" connectNulls stroke="#FFB347" strokeWidth={2} dot={{ r: 3 }} isAnimationActive={false} />
            </ComposedChart>
          </ChartBox>
          <div className="mt-2 overflow-x-auto">
            <table className="grid-table" style={{ minWidth: 520 }}>
              <thead>
                <tr>
                  <th>Month</th>
                  <th className="text-right">Revenue</th>
                  <th className="text-right">Growth</th>
                  <th className="text-right">Orders</th>
                  <th className="text-right">AOV</th>
                  <th className="text-right">Net profit</th>
                </tr>
              </thead>
              <tbody>
                {[...data.months].reverse().slice(0, 6).map((m, i) => (
                  <tr key={m.month}>
                    <td>
                      {monthLabel(m.month, true)}
                      {i === 0 && <span className="ml-1 text-[10px] text-dim">(so far)</span>}
                    </td>
                    <td className="text-right">{fmtEur0(m.revenue)}</td>
                    <td className={`text-right ${i === 0 ? "text-dim" : (m.growth ?? 0) >= 0 ? "text-green" : "text-red"}`}>{i === 0 ? "—" : fmtSignedPct(m.growth)}</td>
                    <td className="text-right">{m.orders}</td>
                    <td className="text-right">{fmtEur(m.aov)}</td>
                    <td className="text-right">{fmtEur0(m.netProfit)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>

        <Panel title="Channel mix · last 90 days" color="#FF4FD8">
          <div className="grid items-center gap-3 sm:grid-cols-[180px_1fr] 2xl:grid-cols-1">
            <ChartBox height={180}>
              <PieChart>
                <Pie data={data.channelMix} dataKey="revenue" nameKey="label" innerRadius={50} outerRadius={80} stroke="#0A0E2E" strokeWidth={3} isAnimationActive={false}>
                  {data.channelMix.map((c) => (
                    <Cell key={c.id} fill={c.color} />
                  ))}
                </Pie>
                <Tooltip {...tooltip} formatter={(v: number) => fmtEur0(v)} />
              </PieChart>
            </ChartBox>
            <ul className="space-y-2">
              {data.channelMix.map((c) => (
                <li key={c.id}>
                  <div className="flex justify-between text-[12px]">
                    <span style={{ color: c.color }}>■ {c.label}</span>
                    <span>
                      {fmtEur0(c.revenue)} <span className="text-dim">({fmtPct(mixTotal ? c.revenue / mixTotal : null)})</span>
                    </span>
                  </div>
                  <div className="text-[10.5px] text-dim">
                    {c.orders} orders · avg {fmtEur(c.aov)}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </Panel>
      </div>

      <Panel title="Best-selling products · last 90 days" color="#FFB347">
        {data.best.length === 0 ? (
          <Empty>No sales yet</Empty>
        ) : (
          <ChartBox height={Math.max(200, data.best.length * 30)}>
            <BarChart data={data.best} layout="vertical" margin={{ left: 10, right: 20 }}>
              <CartesianGrid {...grid} horizontal={false} vertical />
              <XAxis type="number" {...axis} />
              <YAxis type="category" dataKey="name" {...axis} width={170} />
              <Tooltip {...tooltip} formatter={(v: number, n: string) => [n === "units" ? `${v} units` : fmtEur0(v), n]} />
              <Bar dataKey="units" fill="#FFB347" isAnimationActive={false} />
            </BarChart>
          </ChartBox>
        )}
      </Panel>
    </div>
  );
}
