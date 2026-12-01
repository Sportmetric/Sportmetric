import { useState } from "react";
import { Badge, Btn, CsvImport, DemoTag, Empty, Field, Modal, Panel, StatCard, useAction } from "../components/ui";
import { send, useApi } from "../lib/api";
import { downloadCsv, fmtDate, fmtDateShort, fmtEur, fmtEur0, fmtNum, fmtPct, relativeDays, todayISO } from "../lib/format";
import type { ShellState } from "../shell/types";

interface Product {
  id: string;
  sku: string;
  model: string;
  color: string;
  category: string;
  ean: string;
  unitCost: number | null;
  price: number | null;
  wholesalePrice: number | null;
  lowStockThreshold: number | null;
  active: boolean;
  isDemo: boolean;
  stock: { qty: number; sold: number; incoming: number; nextEta: string | null; threshold: number; state: "out" | "low" | "ok"; dailyRate: number };
  avgCost: number | null;
  netPrice: number | null;
  unitMargin: number | null;
  marginPct: number | null;
  stockValue: number;
}
interface FactoryOrder {
  id: string;
  reference: string;
  supplier: string;
  orderedOn: string | null;
  eta: string | null;
  status: string;
  freightCost: number;
  note: string;
  createdBy: string;
  isDemo: boolean;
  items: { id: string; productId: string; qty: number; unitCost: number | null; name: string }[];
}
interface Movement {
  id: string;
  date: string;
  qty: number;
  kind: string;
  note: string;
  name: string;
}
export interface WarehouseData {
  products: Product[];
  factoryOrders: FactoryOrder[];
  movements: Movement[];
}

const FO_STATUS: Record<string, { label: string; color: string }> = {
  draft: { label: "Draft (not ordered)", color: "#9A93C9" },
  ordered: { label: "Ordered", color: "#7AA8FF" },
  in_production: { label: "In production", color: "#B98BFF" },
  in_transit: { label: "In transit", color: "#FFB347" },
  arrived: { label: "Arrived", color: "#5CFF8A" },
};
const STATE_COLOR = { out: "#FF5470", low: "#FFB347", ok: "#3EF5C8" };

export function Warehouse(_: { state: ShellState | null }) {
  const { data } = useApi<WarehouseData>("/warehouse");
  const act = useAction();
  const [adjust, setAdjust] = useState<Product | null>(null);
  const [edit, setEdit] = useState<Product | "new" | null>(null);
  const [newFo, setNewFo] = useState(false);
  const [showInactive, setShowInactive] = useState(false);
  if (!data) return <Empty>Loading…</Empty>;

  const active = data.products.filter((p) => p.active);
  const list = showInactive ? data.products : active;
  const low = active.filter((p) => p.stock.state !== "ok");
  const units = active.reduce((s, p) => s + Math.max(p.stock.qty, 0), 0);
  const value = active.reduce((s, p) => s + p.stockValue, 0);
  const incoming = data.factoryOrders.filter((f) => f.status !== "arrived" && f.status !== "draft").reduce((s, f) => s + f.items.reduce((a, i) => a + i.qty, 0), 0);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-4">
        <StatCard label="Units in stock" value={fmtNum(units)} sub={`${active.length} active SKUs`} color="teal" />
        <StatCard label="Stock value (at cost)" value={fmtEur0(value)} sub="average landed cost" color="green" />
        <StatCard label="Low / out of stock" value={low.length} sub={low.length ? low.map((p) => p.sku).slice(0, 3).join(", ") : "all good"} color={low.length ? "pink" : "teal"} />
        <StatCard label="Incoming from factory" value={fmtNum(incoming)} sub={`${data.factoryOrders.filter((f) => f.status !== "arrived" && f.status !== "draft").length} open orders`} color="amber" />
      </div>

      {low.length > 0 && (
        <Panel title="Low-stock alerts" color="#FF5470">
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {low.map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-2 border-l-4 bg-black/25 px-2 py-1.5" style={{ borderColor: STATE_COLOR[p.stock.state] }}>
                <div className="min-w-0">
                  <div className="truncate text-[12.5px]">
                    {p.model} · {p.color}
                  </div>
                  <div className="text-[11px] text-dim">
                    {p.stock.qty} left (threshold {p.stock.threshold}) · {p.stock.dailyRate > 0 ? `about ${Math.floor(Math.max(p.stock.qty, 0) / p.stock.dailyRate)} days of sales` : "slow mover"}
                    {p.stock.incoming ? ` · ${p.stock.incoming} incoming ${p.stock.nextEta ? relativeDays(p.stock.nextEta) : ""}` : ""}
                  </div>
                </div>
                <Badge color={STATE_COLOR[p.stock.state]}>{p.stock.state === "out" ? "OUT" : "LOW"}</Badge>
              </div>
            ))}
          </div>
          <p className="mt-2 text-[11px] text-dim">The Quartermaster drafts a reorder for each of these in Approvals (unless a factory order is already open).</p>
        </Panel>
      )}

      <Panel
        title="Inventory per SKU"
        color="#3EF5C8"
        right={
          <>
            <Btn color="#3EF5C8" solid onClick={() => setEdit("new")}>
              + Add SKU
            </Btn>
            <CsvImport kind="inventory" color="#3EF5C8" />
            <Btn
              color="#9A93C9"
              onClick={() =>
                downloadCsv(`inventory-${todayISO()}.csv`, [
                  ["sku", "model", "color", "category", "ean", "unit_cost", "price", "wholesale_price", "stock", "low_stock_threshold"],
                  ...data.products.map((p) => [p.sku, p.model, p.color, p.category, p.ean, p.avgCost?.toFixed(2), p.price, p.wholesalePrice, p.stock.qty, p.lowStockThreshold ?? ""]),
                ])
              }
            >
              ⇩ CSV
            </Btn>
          </>
        }
      >
        {list.length === 0 ? (
          <Empty>No products yet. Add a SKU or import an inventory CSV.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="grid-table" style={{ minWidth: 960 }}>
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Model · colour</th>
                  <th>EAN</th>
                  <th>Stock</th>
                  <th className="text-right">Incoming</th>
                  <th className="text-right">Cost</th>
                  <th className="text-right">Price</th>
                  <th className="text-right">Margin / unit</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {list.map((p) => {
                  const pct = Math.min(100, (Math.max(p.stock.qty, 0) / Math.max(p.stock.threshold * 4, 1)) * 100);
                  return (
                    <tr key={p.id} className={p.active ? "" : "opacity-50"}>
                      <td className="whitespace-nowrap font-bold">
                        {p.sku}
                        <DemoTag on={p.isDemo} />
                      </td>
                      <td>
                        {p.model} <span className="text-dim">· {p.color}</span>
                        <div className="text-[10.5px] capitalize text-dim">{p.category}</div>
                      </td>
                      <td className="text-[11.5px] text-dim">{p.ean || "—"}</td>
                      <td className="min-w-[130px]">
                        <div className="flex items-center gap-2">
                          <span className="w-8 text-right font-bold" style={{ color: STATE_COLOR[p.stock.state] }}>
                            {p.stock.qty}
                          </span>
                          <div className="h-2.5 flex-1 border border-white/20 bg-black/40">
                            <div className="h-full" style={{ width: `${pct}%`, background: STATE_COLOR[p.stock.state], boxShadow: `0 0 6px ${STATE_COLOR[p.stock.state]}` }} />
                          </div>
                        </div>
                        <div className="text-[10px] text-dim">min {p.stock.threshold} · sold {p.stock.sold}</div>
                      </td>
                      <td className="whitespace-nowrap text-right">
                        {p.stock.incoming ? (
                          <>
                            +{p.stock.incoming}
                            <div className="text-[10px] text-dim">{p.stock.nextEta ? `ETA ${fmtDateShort(p.stock.nextEta)}` : ""}</div>
                          </>
                        ) : (
                          <span className="text-dim">—</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap text-right">{fmtEur(p.avgCost)}</td>
                      <td className="whitespace-nowrap text-right">
                        {fmtEur(p.price)}
                        <div className="text-[10px] text-dim">wholesale {fmtEur(p.wholesalePrice)}</div>
                      </td>
                      <td className="whitespace-nowrap text-right">
                        <span className={p.unitMargin != null && p.unitMargin < 0 ? "text-red" : "text-green"}>{fmtEur(p.unitMargin)}</span>
                        <div className="text-[10px] text-dim">{fmtPct(p.marginPct)} of net price</div>
                      </td>
                      <td className="whitespace-nowrap text-right">
                        <button className="mr-3 font-pixel text-[8px] uppercase text-teal" onClick={() => setAdjust(p)}>
                          ± stock
                        </button>
                        <button className="font-pixel text-[8px] uppercase text-dim hover:text-ink" onClick={() => setEdit(p)}>
                          edit
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-dim">
          <span>Cost = average landed cost from purchases. Margin = price without VAT − cost (before Skroutz fee).</span>
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={showInactive} onChange={(e) => setShowInactive(e.target.checked)} /> show inactive SKUs
          </label>
        </div>
      </Panel>

      <div className="grid gap-4 xl:grid-cols-[2fr_1fr]">
        <Panel
          title="Factory orders"
          color="#FFB347"
          right={
            <Btn color="#FFB347" solid onClick={() => setNewFo(true)}>
              + Factory order
            </Btn>
          }
        >
          {data.factoryOrders.length === 0 ? (
            <Empty>No factory orders</Empty>
          ) : (
            <ul className="space-y-2">
              {data.factoryOrders.map((f) => (
                <li key={f.id} className={`border-2 bg-black/25 p-2.5 ${f.status === "arrived" ? "opacity-60" : ""}`} style={{ borderColor: `${FO_STATUS[f.status]?.color ?? "#9A93C9"}66` }}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-bold">{f.reference}</span>
                      <DemoTag on={f.isDemo} />
                      <span className="ml-2 text-[11.5px] text-dim">{f.supplier}</span>
                      {f.createdBy === "quartermaster" && <span className="ml-2 font-pixel text-[7.5px] text-teal">FROM QUARTERMASTER</span>}
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        aria-label="Factory order status"
                        className="input !w-auto !py-1 font-pixel !text-[8px] uppercase"
                        style={{ color: FO_STATUS[f.status]?.color }}
                        value={f.status}
                        onChange={(e) => act(() => send("PATCH", `/factory-orders/${f.id}`, { status: e.target.value }), e.target.value === "arrived" ? "Arrived: stock added to the warehouse" : "Status updated")}
                      >
                        {Object.entries(FO_STATUS).map(([k, v]) => (
                          <option key={k} value={k} disabled={f.status === "arrived" && k !== "arrived"}>
                            {v.label}
                          </option>
                        ))}
                      </select>
                      {f.status === "draft" && (
                        <button className="text-[11px] text-dim hover:text-red" onClick={() => act(() => send("DELETE", `/factory-orders/${f.id}`), "Draft removed")} aria-label="Delete draft">
                          ✕
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="mt-1 text-[12px]">{f.items.map((i) => `${i.qty}× ${i.name}`).join(", ")}</div>
                  <div className="mt-0.5 flex flex-wrap gap-x-4 text-[11px] text-dim">
                    {f.orderedOn && <span>ordered {fmtDate(f.orderedOn)}</span>}
                    {f.eta && f.status !== "arrived" && (
                      <span className="text-amber">
                        ETA {fmtDate(f.eta)} ({relativeDays(f.eta)})
                      </span>
                    )}
                    <span>goods {fmtEur0(f.items.reduce((s, i) => s + i.qty * (i.unitCost ?? 0), 0))}</span>
                    {f.freightCost > 0 && <span>freight {fmtEur0(f.freightCost)}</span>}
                  </div>
                  {f.note && <div className="mt-1 text-[11px] text-dim">{f.note}</div>}
                </li>
              ))}
            </ul>
          )}
          <p className="mt-2 text-[11px] text-dim">Setting a factory order to “Arrived” adds its units to stock (once).</p>
        </Panel>
        <Panel title="Recent stock movements" color="#7AA8FF">
          {data.movements.length === 0 ? (
            <Empty>Nothing yet</Empty>
          ) : (
            <ul className="max-h-[360px] space-y-1 overflow-y-auto text-[12px]">
              {data.movements.map((m) => (
                <li key={m.id} className="flex justify-between gap-2 border-b border-dashed border-white/10 py-1">
                  <span className="min-w-0">
                    <span className="text-dim">{fmtDateShort(m.date)}</span> {m.name}
                    <div className="truncate text-[10.5px] text-dim">{m.note || m.kind}</div>
                  </span>
                  <span className={`font-bold ${m.qty > 0 ? "text-green" : "text-red"}`}>
                    {m.qty > 0 ? "+" : ""}
                    {m.qty}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-2 text-[11px] text-dim">Sales are taken from orders automatically.</p>
        </Panel>
      </div>

      <AdjustStock product={adjust} onClose={() => setAdjust(null)} />
      <EditProduct product={edit} onClose={() => setEdit(null)} />
      <NewFactoryOrder open={newFo} onClose={() => setNewFo(false)} products={active} />
    </div>
  );
}

function AdjustStock({ product, onClose }: { product: Product | null; onClose: () => void }) {
  const act = useAction();
  const [mode, setMode] = useState<"count" | "add" | "remove">("count");
  const [qty, setQty] = useState("");
  const [cost, setCost] = useState("");
  const [note, setNote] = useState("");
  if (!product) return null;
  const n = Number(qty);
  const delta = mode === "count" ? n - product.stock.qty : mode === "add" ? n : -n;
  const save = async () => {
    const r = await act(
      () => send("POST", "/stock", { productId: product.id, qty: delta, kind: mode === "add" && cost ? "purchase" : mode === "count" ? "count" : "adjustment", unitCost: mode === "add" && cost ? Number(cost) : null, note: note || (mode === "count" ? "Stock count" : "") }),
      "Stock updated",
    );
    if (r) {
      setQty("");
      setNote("");
      setCost("");
      onClose();
    }
  };
  return (
    <Modal open onClose={onClose} title={`Stock · ${product.sku}`}>
      <p className="mb-3 text-[12px] text-dim">
        Now: <b className="text-ink">{product.stock.qty}</b> units
      </p>
      <div className="mb-3 flex gap-2">
        {(["count", "add", "remove"] as const).map((m) => (
          <Btn key={m} color="#3EF5C8" solid={mode === m} onClick={() => setMode(m)}>
            {m === "count" ? "I counted" : m === "add" ? "Add" : "Remove"}
          </Btn>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label={mode === "count" ? "Units on the shelf" : "Units"}>
          <input className="input" inputMode="numeric" value={qty} onChange={(e) => setQty(e.target.value)} autoFocus />
        </Field>
        {mode === "add" && (
          <Field label="Unit cost € (if bought)">
            <input className="input" inputMode="decimal" value={cost} onChange={(e) => setCost(e.target.value)} />
          </Field>
        )}
        <Field label="Note" className="col-span-2">
          <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. 2 defective, samples for press" />
        </Field>
      </div>
      <div className="mt-4 flex items-center justify-between">
        <span className="text-[12px] text-dim">{qty !== "" && `Change: ${delta > 0 ? "+" : ""}${delta}`}</span>
        <Btn color="#3EF5C8" solid disabled={qty === "" || !Number.isFinite(n) || delta === 0} onClick={save}>
          Save
        </Btn>
      </div>
    </Modal>
  );
}

function EditProduct({ product, onClose }: { product: Product | "new" | null; onClose: () => void }) {
  const act = useAction();
  const isNew = product === "new";
  const p = isNew || !product ? null : product;
  const init = {
    sku: p?.sku ?? "",
    model: p?.model ?? "",
    color: p?.color ?? "",
    category: p?.category ?? "glasses",
    ean: p?.ean ?? "",
    unitCost: String(p?.unitCost ?? ""),
    price: String(p?.price ?? ""),
    wholesalePrice: String(p?.wholesalePrice ?? ""),
    lowStockThreshold: String(p?.lowStockThreshold ?? ""),
    openingStock: "",
  };
  const [f, setF] = useState(init);
  const [key, setKey] = useState<string | null>(null);
  const id = isNew ? "new" : p?.id ?? null;
  if (id !== key) {
    setKey(id);
    setF(init);
  }
  if (!product) return null;
  const num = (v: string) => (v === "" ? null : Number(v.replace(",", ".")));
  const save = async () => {
    const body = { ...f, unitCost: num(f.unitCost), price: num(f.price), wholesalePrice: num(f.wholesalePrice), lowStockThreshold: num(f.lowStockThreshold) };
    const r = await act(() => (isNew ? send("POST", "/products", body) : send("PATCH", `/products/${p!.id}`, body)), isNew ? "SKU added" : "Saved");
    if (r) onClose();
  };
  const text = (k: keyof typeof f, label: string, cls = "", mode?: "decimal" | "numeric") => (
    <Field label={label} className={cls}>
      <input className="input" inputMode={mode} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
    </Field>
  );
  return (
    <Modal open onClose={onClose} title={isNew ? "Add SKU" : `Edit ${p!.sku}`}>
      <div className="grid grid-cols-2 gap-3">
        {text("sku", "SKU")}
        <Field label="Category">
          <select className="input" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>
            {["glasses", "watch", "ring", "band"].map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Field>
        {text("model", "Model")}
        {text("color", "Colour")}
        {text("ean", "EAN barcode", "col-span-2", "numeric")}
        {text("unitCost", "Landed cost € (excl. VAT)", "", "decimal")}
        {text("price", "Selling price € (incl. VAT)", "", "decimal")}
        {text("wholesalePrice", "Wholesale € (incl. VAT)", "", "decimal")}
        {text("lowStockThreshold", "Low-stock threshold", "", "numeric")}
        {isNew && text("openingStock", "Opening stock (units)", "", "numeric")}
      </div>
      <div className="mt-4 flex justify-between">
        {!isNew && p ? (
          <Btn color={p.active ? "#FF5470" : "#5CFF8A"} onClick={() => act(() => send("PATCH", `/products/${p.id}`, { active: !p.active }), p.active ? "SKU hidden" : "SKU active again").then(onClose)}>
            {p.active ? "Deactivate" : "Reactivate"}
          </Btn>
        ) : (
          <span />
        )}
        <Btn color="#3EF5C8" solid onClick={save} disabled={!f.sku || !f.model}>
          Save
        </Btn>
      </div>
    </Modal>
  );
}

function NewFactoryOrder({ open, onClose, products }: { open: boolean; onClose: () => void; products: Product[] }) {
  const act = useAction();
  const [f, setF] = useState({ reference: "", supplier: "", orderedOn: todayISO(), eta: "", status: "ordered", freightCost: "" });
  const [items, setItems] = useState([{ productId: "", qty: "", unitCost: "" }]);
  const setItem = (i: number, patch: Partial<(typeof items)[number]>) => setItems((xs) => xs.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const save = async () => {
    const r = await act(() => send("POST", "/factory-orders", { ...f, items: items.filter((i) => i.productId && Number(i.qty) > 0) }), "Factory order added");
    if (r) {
      setItems([{ productId: "", qty: "", unitCost: "" }]);
      onClose();
    }
  };
  return (
    <Modal open={open} onClose={onClose} title="New factory order" wide>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Field label="Reference">
          <input className="input" value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value })} placeholder="PO / invoice no." />
        </Field>
        <Field label="Supplier">
          <input className="input" value={f.supplier} onChange={(e) => setF({ ...f, supplier: e.target.value })} />
        </Field>
        <Field label="Status">
          <select className="input" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>
            {Object.entries(FO_STATUS)
              .filter(([k]) => k !== "arrived")
              .map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
          </select>
        </Field>
        <Field label="Ordered on">
          <input type="date" className="input" value={f.orderedOn} onChange={(e) => setF({ ...f, orderedOn: e.target.value })} />
        </Field>
        <Field label="ETA">
          <input type="date" className="input" value={f.eta} onChange={(e) => setF({ ...f, eta: e.target.value })} />
        </Field>
        <Field label="Freight €">
          <input className="input" inputMode="decimal" value={f.freightCost} onChange={(e) => setF({ ...f, freightCost: e.target.value })} />
        </Field>
      </div>
      <div className="mt-4 space-y-2">
        <div className="font-pixel text-[8px] uppercase text-dim">Items (unit cost excl. VAT)</div>
        {items.map((it, i) => (
          <div key={i} className="grid grid-cols-[1fr_70px_80px] gap-2">
            <select className="input" value={it.productId} onChange={(e) => setItem(i, { productId: e.target.value, unitCost: it.unitCost || String(products.find((p) => p.id === e.target.value)?.avgCost?.toFixed(2) ?? "") })}>
              <option value="">Pick a SKU…</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.sku} · {p.model} {p.color}
                </option>
              ))}
            </select>
            <input className="input" inputMode="numeric" placeholder="qty" value={it.qty} onChange={(e) => setItem(i, { qty: e.target.value })} />
            <input className="input" inputMode="decimal" placeholder="€/unit" value={it.unitCost} onChange={(e) => setItem(i, { unitCost: e.target.value })} />
          </div>
        ))}
        <button className="font-pixel text-[8px] uppercase text-teal" onClick={() => setItems((xs) => [...xs, { productId: "", qty: "", unitCost: "" }])}>
          + another SKU
        </button>
      </div>
      <div className="mt-4 flex justify-end">
        <Btn color="#FFB347" solid onClick={save} disabled={!items.some((i) => i.productId && Number(i.qty) > 0)}>
          Save factory order
        </Btn>
      </div>
    </Modal>
  );
}
