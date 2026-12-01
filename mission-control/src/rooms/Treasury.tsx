import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Legend, Tooltip, XAxis, YAxis } from "recharts";
import { categoryLabel, config, isStockPurchase } from "../../mission.config";
import { ChartBox, axis, grid, tooltip } from "../components/charts";
import { Badge, Btn, CsvImport, DemoTag, Empty, Field, Modal, Panel, StatCard, useAction } from "../components/ui";
import { send, useApi } from "../lib/api";
import { downloadCsv, fmtDateShort, fmtEur, fmtEur0, fmtPct, monthLabel, todayISO } from "../lib/format";
import type { ShellState } from "../shell/types";

interface MonthRow {
  month: string;
  revenue: number;
  netRevenue: number;
  orderProfit: number;
  spend: number;
  opex: number;
  netProfit: number;
  orders: number;
}
interface Expense {
  id: string;
  date: string;
  category: string | null;
  description: string;
  supplier: string;
  amount: number;
  reviewed: boolean;
  isDemo: boolean;
}
interface TreasuryData {
  months: MonthRow[];
  byCategory: { id: string; label: string; months: number[] }[];
  uncategorised: number;
  expenses: Expense[];
  products: { productId: string; name: string; units: number; revenue: number; net: number; cost: number; profit: number; margin: number | null }[];
}

const CAT_COLORS = ["#FFB347", "#3EF5C8", "#7AA8FF", "#FF4FD8", "#B98BFF", "#5CFF8A", "#FFE07A", "#FF5470", "#9A93C9"];

export function Treasury(_: { state: ShellState | null }) {
  const { data } = useApi<TreasuryData>("/treasury");
  const act = useAction();
  const [adding, setAdding] = useState(false);
  const [filter, setFilter] = useState("");
  const chart = useMemo(
    () =>
      data?.months.map((m, i) => ({
        label: monthLabel(m.month, true),
        ...Object.fromEntries(data.byCategory.map((c) => [c.id, c.months[i]])),
      })) ?? [],
    [data],
  );
  if (!data) return <Empty>Loading…</Empty>;

  const cur = data.months[data.months.length - 1];
  const prev = data.months[data.months.length - 2];
  const expenses = data.expenses.filter((e) => !filter || (filter === "none" ? !e.category : e.category === filter));
  const usedCats = data.byCategory.filter((c) => c.months.some((v) => v > 0));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-5">
        <StatCard label="Spend · this month" value={fmtEur0(cur.spend)} sub={`last month ${fmtEur0(prev.spend)}`} color="pink" />
        <StatCard label="Operating spend" value={fmtEur0(cur.opex)} sub="without stock purchases" color="amber" />
        <StatCard label="Net profit · this month" value={fmtEur0(cur.netProfit)} sub={`last month ${fmtEur0(prev.netProfit)}`} color={cur.netProfit >= 0 ? "green" : "red"} />
        <StatCard label="Net margin" value={fmtPct(cur.netRevenue ? cur.netProfit / cur.netRevenue : null)} sub={`last month ${fmtPct(prev.netRevenue ? prev.netProfit / prev.netRevenue : null)}`} color="teal" />
        <StatCard label="Uncategorised" value={fmtEur0(data.uncategorised)} sub="the Treasurer suggests a category" color="blue" onClick={() => setFilter("none")} />
      </div>

      <div className="grid gap-4 2xl:grid-cols-2">
        <Panel title="Spend by category · 6 months" color="#FF4FD8">
          <ChartBox height={270}>
            <BarChart data={chart} margin={{ left: -6, right: 4, top: 6 }}>
              <CartesianGrid {...grid} />
              <XAxis dataKey="label" {...axis} />
              <YAxis {...axis} width={56} tickFormatter={(v) => (v >= 1000 ? `€${(v / 1000).toFixed(0)}k` : `€${v}`)} />
              <Tooltip {...tooltip} formatter={(v: number, n: string) => [fmtEur(v), categoryLabel(n)]} />
              <Legend wrapperStyle={{ fontSize: 10, fontFamily: "Space Mono" }} formatter={(v) => categoryLabel(v)} />
              {usedCats.map((c) => (
                <Bar key={c.id} dataKey={c.id} stackId="a" isAnimationActive={false} fill={CAT_COLORS[config.expenseCategories.findIndex((x) => x.id === c.id) % CAT_COLORS.length]} />
              ))}
            </BarChart>
          </ChartBox>
          <p className="text-[11px] text-dim">Stock purchases are big, lumpy payments; they reach profit as product cost when the units are sold.</p>
        </Panel>

        <Panel title="Monthly profit" color="#5CFF8A">
          <div className="overflow-x-auto">
            <table className="grid-table" style={{ minWidth: 560 }}>
              <thead>
                <tr>
                  <th>Month</th>
                  <th className="text-right">Revenue</th>
                  <th className="text-right">Order profit</th>
                  <th className="text-right">Operating spend</th>
                  <th className="text-right">Net profit</th>
                  <th className="text-right">Margin</th>
                </tr>
              </thead>
              <tbody>
                {[...data.months].reverse().map((m) => (
                  <tr key={m.month}>
                    <td>{monthLabel(m.month, true)}</td>
                    <td className="text-right">{fmtEur0(m.revenue)}</td>
                    <td className="text-right">{fmtEur0(m.orderProfit)}</td>
                    <td className="text-right text-pink">−{fmtEur0(m.opex)}</td>
                    <td className={`text-right font-bold ${m.netProfit >= 0 ? "text-green" : "text-red"}`}>{fmtEur0(m.netProfit)}</td>
                    <td className="text-right">{fmtPct(m.netRevenue ? m.netProfit / m.netRevenue : null)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[11px] text-dim">Order profit = revenue without VAT − Skroutz fee − product cost − shipping. Net profit = order profit − operating spend.</p>
        </Panel>
      </div>

      <Panel title="Profit & margin per product · last 90 days" color="#3EF5C8">
        {data.products.length === 0 ? (
          <Empty>No sales in the last 90 days</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="grid-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th className="text-right">Units</th>
                  <th className="text-right">Revenue</th>
                  <th className="text-right">Cost</th>
                  <th className="text-right">Profit</th>
                  <th>Margin</th>
                </tr>
              </thead>
              <tbody>
                {data.products.map((p) => (
                  <tr key={p.productId}>
                    <td>{p.name}</td>
                    <td className="text-right">{p.units}</td>
                    <td className="text-right">{fmtEur0(p.revenue)}</td>
                    <td className="text-right text-dim">{fmtEur0(p.cost)}</td>
                    <td className={`text-right font-bold ${p.profit >= 0 ? "text-green" : "text-red"}`}>{fmtEur0(p.profit)}</td>
                    <td className="min-w-[140px]">
                      <div className="flex items-center gap-2">
                        <div className="h-2 flex-1 bg-black/40">
                          <div className="h-full bg-teal" style={{ width: `${Math.max(0, Math.min(100, (p.margin ?? 0) * 100))}%`, boxShadow: "0 0 6px #3EF5C8" }} />
                        </div>
                        <span className="w-10 text-right">{fmtPct(p.margin)}</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Panel
        title={`Expenses (${expenses.length})`}
        color="#FF4FD8"
        right={
          <>
            <select className="input !w-auto !py-1 text-[12px]" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter by category">
              <option value="">All categories</option>
              <option value="none">Uncategorised</option>
              {config.expenseCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
            <Btn color="#FF4FD8" solid onClick={() => setAdding(true)}>
              + Add expense
            </Btn>
            <CsvImport kind="expenses" color="#FF4FD8" />
            <Btn color="#9A93C9" onClick={() => downloadCsv(`expenses-${todayISO()}.csv`, [["date", "supplier", "description", "amount", "category"], ...expenses.map((e) => [e.date, e.supplier, e.description, e.amount.toFixed(2), categoryLabel(e.category)])])}>
              ⇩ CSV
            </Btn>
          </>
        }
      >
        {expenses.length === 0 ? (
          <Empty>No expenses here</Empty>
        ) : (
          <div className="max-h-[460px] overflow-auto">
            <table className="grid-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Supplier</th>
                  <th>Description</th>
                  <th>Category</th>
                  <th className="text-right">Amount</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {expenses.map((e) => (
                  <tr key={e.id}>
                    <td className="whitespace-nowrap">{fmtDateShort(e.date)}</td>
                    <td>
                      {e.supplier}
                      <DemoTag on={e.isDemo} />
                    </td>
                    <td className="text-dim">{e.description}</td>
                    <td>
                      <select
                        aria-label="Category"
                        className="bg-transparent text-[12px] outline-none"
                        style={{ color: e.category ? (isStockPurchase(e.category) ? "#7AA8FF" : "#E9E6FF") : "#FFB347" }}
                        value={e.category ?? ""}
                        onChange={(ev) => act(() => send("PATCH", `/expenses/${e.id}`, { category: ev.target.value || null }), "Category saved")}
                      >
                        <option value="" className="bg-deep">
                          — uncategorised —
                        </option>
                        {config.expenseCategories.map((c) => (
                          <option key={c.id} value={c.id} className="bg-deep">
                            {c.label}
                          </option>
                        ))}
                      </select>
                      {!e.reviewed && e.category && (
                        <span className="ml-1">
                          <Badge color="#FFB347">new</Badge>
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap text-right font-bold">{fmtEur(e.amount)}</td>
                    <td className="text-right">
                      <button className="text-dim hover:text-red" onClick={() => confirm(`Delete "${e.description || e.supplier}"?`) && act(() => send("DELETE", `/expenses/${e.id}`), "Deleted")} aria-label="Delete expense">
                        ✕
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <AddExpense open={adding} onClose={() => setAdding(false)} />
    </div>
  );
}

function AddExpense({ open, onClose }: { open: boolean; onClose: () => void }) {
  const act = useAction();
  const blank = { date: todayISO(), supplier: "", description: "", amount: "", category: "" };
  const [f, setF] = useState(blank);
  const save = async () => {
    const r = await act(() => send("POST", "/expenses", { ...f, amount: Number(f.amount.replace(",", ".")) }), f.category ? "Expense saved" : "Saved. The Treasurer will suggest a category.");
    if (r) {
      setF(blank);
      onClose();
    }
  };
  return (
    <Modal open={open} onClose={onClose} title="Add expense">
      <div className="grid grid-cols-2 gap-3">
        <Field label="Date">
          <input type="date" className="input" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
        </Field>
        <Field label="Amount € (incl. VAT)">
          <input className="input" inputMode="decimal" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} autoFocus />
        </Field>
        <Field label="Supplier" className="col-span-2">
          <input className="input" value={f.supplier} onChange={(e) => setF({ ...f, supplier: e.target.value })} />
        </Field>
        <Field label="Description" className="col-span-2">
          <input className="input" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
        </Field>
        <Field label="Category (or leave it to the Treasurer)" className="col-span-2">
          <select className="input" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>
            <option value="">Let the Treasurer suggest one</option>
            {config.expenseCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </Field>
      </div>
      <div className="mt-4 flex justify-end">
        <Btn color="#FF4FD8" solid onClick={save} disabled={!f.amount || !f.date}>
          Save expense
        </Btn>
      </div>
    </Modal>
  );
}
