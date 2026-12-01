import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Tooltip, XAxis, YAxis } from "recharts";
import { channelColor, channelLabel, config } from "../../mission.config";
import { ChartBox, axis, grid, tooltip } from "../components/charts";
import { Badge, Btn, CsvImport, DemoTag, Empty, Field, Modal, Panel, StatCard, Tabs, useAction } from "../components/ui";
import { send, useApi } from "../lib/api";
import { downloadCsv, fmtDateShort, fmtEur, fmtEur0, fmtSignedPct, todayISO } from "../lib/format";
import type { ShellState } from "../shell/types";

interface RevenueData {
  totals: Record<string, { month: number; orders: number; last30: number }>;
  prevMonthRevenue: number;
  prevMonthByChannel: Record<string, number>;
  daily: Record<string, number | string>[];
  orders: { id: string; number: string; date: string; channel: string; customer: string; status: string; isDemo: boolean; units: number; items: string; gross: number; profit: number; margin: number | null }[];
}

export const ORDER_STATUSES = ["pending", "paid", "shipped", "delivered", "returned", "cancelled"];
const STATUS_COLOR: Record<string, string> = { pending: "#FFB347", paid: "#3EF5C8", shipped: "#7AA8FF", delivered: "#5CFF8A", returned: "#FF5470", cancelled: "#9A93C9" };

export function RevenueBay(_: { state: ShellState | null }) {
  const { data } = useApi<RevenueData>("/revenue");
  const [tab, setTab] = useState<string>("all");
  const [adding, setAdding] = useState(false);
  const act = useAction();

  const total = useMemo(() => (data ? Object.values(data.totals).reduce((s, t) => s + t.month, 0) : 0), [data]);
  const orders = useMemo(() => (data ? data.orders.filter((o) => tab === "all" || o.channel === tab) : []), [data, tab]);
  if (!data) return <Empty>Loading…</Empty>;

  const vsLast = (cur: number, prev: number) => (prev ? `${fmtSignedPct((cur - prev) / prev)} vs last month (so far)` : "no sales last month");
  const daily = data.daily.map((d) => ({ ...d, label: fmtDateShort(d.date as string) }));
  const channels = tab === "all" ? config.channels : config.channels.filter((c) => c.id === tab);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-5">
        <div className="col-span-2 md:col-span-1">
          <StatCard label="Total · this month" value={fmtEur0(total)} sub={vsLast(total, data.prevMonthRevenue)} color="amber" onClick={() => setTab("all")} active={tab === "all"} />
        </div>
        {config.channels.map((c, i) => (
          <StatCard
            key={c.id}
            label={c.label}
            value={fmtEur0(data.totals[c.id].month)}
            sub={`${data.totals[c.id].orders} orders · ${fmtEur0(data.totals[c.id].last30)} last 30d`}
            color={(["amber", "teal", "pink", "blue"] as const)[i % 4]}
            onClick={() => setTab(c.id)}
            active={tab === c.id}
          />
        ))}
      </div>

      <Tabs value={tab} onChange={setTab} options={[{ id: "all", label: "All", color: "#FFB347" }, ...config.channels.map((c) => ({ id: c.id, label: c.label, color: c.color }))]} />

      <Panel title={`Daily revenue · last 30 days${tab === "all" ? "" : ` · ${channelLabel(tab)}`}`} color="#FFB347">
        <ChartBox height={240}>
          <BarChart data={daily} margin={{ left: -10, right: 4, top: 6 }}>
            <CartesianGrid {...grid} />
            <XAxis dataKey="label" {...axis} interval="preserveStartEnd" minTickGap={18} />
            <YAxis {...axis} tickFormatter={(v) => `€${v}`} width={56} />
            <Tooltip {...tooltip} formatter={(v: number, n: string) => [fmtEur(v), channelLabel(n)]} />
            {channels.map((c) => (
              <Bar key={c.id} dataKey={c.id} stackId="a" fill={c.color} isAnimationActive={false} />
            ))}
          </BarChart>
        </ChartBox>
      </Panel>

      <Panel
        title={`Recent orders (${orders.length})`}
        color="#FFB347"
        right={
          <>
            <Btn color="#FFB347" solid onClick={() => setAdding(true)}>
              + Add order
            </Btn>
            <CsvImport kind="orders" color="#FFB347" />
            <Btn
              color="#9A93C9"
              onClick={() => downloadCsv(`orders-${todayISO()}.csv`, [["Date", "Number", "Channel", "Customer", "Items", "Status", "Gross €", "Profit €"], ...orders.map((o) => [o.date, o.number, channelLabel(o.channel), o.customer, o.items, o.status, o.gross.toFixed(2), o.profit.toFixed(2)])])}
            >
              ⇩ CSV
            </Btn>
          </>
        }
      >
        {orders.length === 0 ? (
          <Empty>No orders yet. Add one or import a CSV.</Empty>
        ) : (
          <div className="max-h-[480px] overflow-auto">
            <table className="grid-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Order</th>
                  <th>Channel</th>
                  <th>Customer</th>
                  <th>Items</th>
                  <th className="text-right">Gross</th>
                  <th className="text-right">Profit</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {orders.slice(0, 120).map((o) => (
                  <tr key={o.id}>
                    <td className="whitespace-nowrap">{fmtDateShort(o.date)}</td>
                    <td className="whitespace-nowrap">
                      {o.number}
                      <DemoTag on={o.isDemo} />
                    </td>
                    <td>
                      <Badge color={channelColor(o.channel)}>{channelLabel(o.channel)}</Badge>
                    </td>
                    <td className="max-w-[160px] truncate">{o.customer}</td>
                    <td className="max-w-[260px] text-dim">{o.items}</td>
                    <td className="whitespace-nowrap text-right">{fmtEur(o.gross)}</td>
                    <td className={`whitespace-nowrap text-right ${o.profit < 0 ? "text-red" : "text-green"}`}>{fmtEur(o.profit)}</td>
                    <td>
                      <select
                        aria-label="Order status"
                        value={o.status}
                        onChange={(e) => act(() => send("PATCH", `/orders/${o.id}`, { status: e.target.value }), `Order ${o.number} → ${e.target.value}`)}
                        className="bg-transparent font-pixel text-[8px] uppercase outline-none"
                        style={{ color: STATUS_COLOR[o.status] ?? "#E9E6FF" }}
                      >
                        {ORDER_STATUSES.map((s) => (
                          <option key={s} value={s} className="bg-deep">
                            {s}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-2 text-[11px] text-dim">Gross = what the customer paid (incl. VAT). Profit = after VAT, Skroutz fee, product cost and shipping.</p>
      </Panel>

      <AddOrder open={adding} onClose={() => setAdding(false)} defaultChannel={tab === "all" ? "skroutz" : tab} />
    </div>
  );
}

interface ProductLite {
  id: string;
  sku: string;
  model: string;
  color: string;
  price: number | null;
  wholesalePrice: number | null;
  active: boolean;
  stock: { qty: number };
}

function AddOrder({ open, onClose, defaultChannel }: { open: boolean; onClose: () => void; defaultChannel: string }) {
  const { data } = useApi<{ products: ProductLite[] }>("/warehouse");
  const { data: pd } = useApi<{ partners: { id: string; name: string }[] }>("/partners");
  const act = useAction();
  const [f, setF] = useState({ date: todayISO(), channel: defaultChannel, customer: "", status: "paid", shippingCost: "", partnerId: "", notes: "" });
  const [items, setItems] = useState([{ productId: "", qty: "1", unitPrice: "" }]);
  const products = data?.products.filter((p) => p.active) ?? [];
  const wholesale = f.channel === "retail" || f.channel === "b2b";
  const setItem = (i: number, patch: Partial<(typeof items)[number]>) => setItems((xs) => xs.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const total = items.reduce((s, i) => s + (Number(i.qty) || 0) * (Number(i.unitPrice) || 0), 0);
  const save = async () => {
    const r = await act(() => send("POST", "/orders", { ...f, items: items.filter((i) => i.productId) }), "Order saved");
    if (r) {
      setItems([{ productId: "", qty: "1", unitPrice: "" }]);
      setF((x) => ({ ...x, customer: "", notes: "", shippingCost: "" }));
      onClose();
    }
  };
  return (
    <Modal open={open} onClose={onClose} title="Add order" wide>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Field label="Date">
          <input type="date" className="input" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
        </Field>
        <Field label="Channel">
          <select className="input" value={f.channel} onChange={(e) => setF({ ...f, channel: e.target.value })}>
            {config.channels.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Status">
          <select className="input" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>
            {ORDER_STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </Field>
        <Field label="Customer" className="col-span-2">
          <input className="input" value={f.customer} onChange={(e) => setF({ ...f, customer: e.target.value })} placeholder="Name or company" />
        </Field>
        <Field label="Shipping paid by us €">
          <input className="input" inputMode="decimal" value={f.shippingCost} onChange={(e) => setF({ ...f, shippingCost: e.target.value })} placeholder="0" />
        </Field>
        {wholesale && (
          <Field label="Partner (optional)" className="col-span-2 sm:col-span-3">
            <select className="input" value={f.partnerId} onChange={(e) => setF({ ...f, partnerId: e.target.value, customer: f.customer || pd?.partners.find((p) => p.id === e.target.value)?.name || "" })}>
              <option value="">—</option>
              {pd?.partners.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </Field>
        )}
      </div>
      <div className="mt-4 space-y-2">
        <div className="font-pixel text-[8px] uppercase text-dim">Products (prices incl. VAT)</div>
        {items.map((it, i) => (
          <div key={i} className="grid grid-cols-[1fr_64px_90px_28px] gap-2">
            <select
              className="input"
              value={it.productId}
              onChange={(e) => {
                const p = products.find((x) => x.id === e.target.value);
                setItem(i, { productId: e.target.value, unitPrice: String((wholesale ? p?.wholesalePrice : p?.price) ?? "") });
              }}
            >
              <option value="">Pick a product…</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.model} {p.color} · {p.sku} ({p.stock.qty} in stock)
                </option>
              ))}
            </select>
            <input className="input" inputMode="numeric" value={it.qty} onChange={(e) => setItem(i, { qty: e.target.value })} aria-label="Quantity" />
            <input className="input" inputMode="decimal" value={it.unitPrice} onChange={(e) => setItem(i, { unitPrice: e.target.value })} aria-label="Unit price" placeholder="€" />
            <button className="text-dim hover:text-red" onClick={() => setItems((xs) => (xs.length > 1 ? xs.filter((_, j) => j !== i) : xs))} aria-label="Remove line">
              ✕
            </button>
          </div>
        ))}
        <button className="font-pixel text-[8px] uppercase text-teal" onClick={() => setItems((xs) => [...xs, { productId: "", qty: "1", unitPrice: "" }])}>
          + another product
        </button>
      </div>
      <div className="mt-4 flex items-center justify-between">
        <span className="font-wide text-[15px]">{fmtEur(total)}</span>
        <Btn color="#FFB347" solid onClick={save} disabled={!items.some((i) => i.productId)}>
          Save order
        </Btn>
      </div>
    </Modal>
  );
}
