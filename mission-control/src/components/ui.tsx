import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { send } from "../lib/api";

export const Panel = ({ title, right, children, className = "", color }: { title?: ReactNode; right?: ReactNode; children: ReactNode; className?: string; color?: string }) => (
  <section className={`panel p-3 sm:p-4 ${className}`} style={color ? ({ "--line": `${color}66` } as React.CSSProperties) : undefined}>
    {(title || right) && (
      <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
        {title && <h3 className="font-wide text-[12px] font-bold text-ink sm:text-[13px]">{title}</h3>}
        {right && <div className="flex flex-wrap items-center gap-2">{right}</div>}
      </header>
    )}
    {children}
  </section>
);

const CARD = { amber: "#FFB347", green: "#5CFF8A", teal: "#3EF5C8", pink: "#FF4FD8", blue: "#7AA8FF", red: "#FF5470", purple: "#B98BFF" } as const;
export type CardColor = keyof typeof CARD;

export function StatCard({ label, value, sub, color = "teal", onClick, active }: { label: string; value: ReactNode; sub?: ReactNode; color?: CardColor; onClick?: () => void; active?: boolean }) {
  const c = CARD[color];
  const Tag = onClick ? "button" : "div";
  return (
    <Tag
      onClick={onClick}
      className={`relative block w-full overflow-hidden p-3 text-left transition ${onClick ? "cursor-pointer hover:-translate-y-0.5" : ""}`}
      style={{ background: `linear-gradient(160deg, ${c}22, rgba(10,8,40,0.85) 60%)`, border: `2px solid ${c}${active === false ? "55" : ""}`, boxShadow: active === false ? "none" : `0 0 14px -4px ${c}, inset 0 0 18px -8px ${c}` }}
    >
      <div className="font-pixel text-[8.5px] uppercase leading-relaxed" style={{ color: c }}>
        {label}
      </div>
      <div className="mt-1.5 font-wide text-[19px] font-bold text-ink sm:text-[22px]" style={{ textShadow: `0 0 10px ${c}88` }}>
        {value}
      </div>
      {sub && <div className="mt-1 text-[11px] text-dim">{sub}</div>}
    </Tag>
  );
}

export const Btn = ({ children, color, solid, className = "", ...rest }: React.ButtonHTMLAttributes<HTMLButtonElement> & { color?: string; solid?: boolean }) => (
  <button {...rest} className={`btn ${solid ? "btn-solid" : ""} ${className}`} style={color ? ({ "--c": color, ...rest.style } as React.CSSProperties) : rest.style}>
    {children}
  </button>
);

export function Tabs<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { id: T; label: string; color?: string }[] }) {
  return (
    <div className="flex flex-wrap gap-1.5" role="tablist">
      {options.map((o) => (
        <button
          key={o.id}
          role="tab"
          aria-selected={value === o.id}
          onClick={() => onChange(o.id)}
          className="px-2.5 py-1.5 font-pixel text-[9px] uppercase transition"
          style={{ border: `2px solid ${o.color ?? "#3EF5C8"}`, color: value === o.id ? "#120a30" : o.color ?? "#3EF5C8", background: value === o.id ? o.color ?? "#3EF5C8" : "transparent" }}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export const Badge = ({ children, color = "#9A93C9" }: { children: ReactNode; color?: string }) => (
  <span className="inline-block whitespace-nowrap px-1.5 py-[1px] font-pixel text-[8px] uppercase" style={{ color, border: `1px solid ${color}`, background: `${color}18` }}>
    {children}
  </span>
);

export const DemoTag = ({ on }: { on?: boolean }) => (on ? <span className="ml-1 font-pixel text-[7px] text-dim/80">DEMO</span> : null);

export const Field = ({ label, children, className = "" }: { label: string; children: ReactNode; className?: string }) => (
  <label className={`block ${className}`}>
    <span className="mb-1 block font-pixel text-[8px] uppercase text-dim">{label}</span>
    {children}
  </label>
);

export const Empty = ({ children }: { children: ReactNode }) => <div className="py-8 text-center font-pixel text-[9px] uppercase leading-loose text-dim">{children}</div>;

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 backdrop-blur-sm sm:items-center sm:p-4" onClick={onClose}>
      <div className={`panel fade-in max-h-[92vh] w-full overflow-y-auto p-4 ${wide ? "sm:max-w-3xl" : "sm:max-w-lg"}`} onClick={(e) => e.stopPropagation()} role="dialog" aria-label={title}>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-wide text-[13px] font-bold">{title}</h3>
          <button onClick={onClose} className="font-pixel text-[12px] text-dim hover:text-pink" aria-label="Close">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

// ---------- toasts ----------
type Toast = { id: number; text: string; tone: "ok" | "err" };
const ToastCtx = createContext<(text: string, tone?: "ok" | "err") => void>(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const n = useRef(0);
  const push = useCallback((text: string, tone: "ok" | "err" = "ok") => {
    const id = ++n.current;
    setItems((x) => [...x, { id, text, tone }]);
    setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), 4000);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="fixed bottom-3 left-1/2 z-[60] flex w-[92vw] max-w-sm -translate-x-1/2 flex-col gap-2">
        {items.map((t) => (
          <div key={t.id} className="fade-in panel px-3 py-2 text-[12px]" style={{ "--line": t.tone === "ok" ? "#3EF5C8" : "#FF5470" } as React.CSSProperties}>
            <span className={`mr-2 font-pixel text-[9px] ${t.tone === "ok" ? "text-teal" : "text-red"}`}>{t.tone === "ok" ? "OK" : "ERR"}</span>
            {t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

/** Wraps a mutating call: shows a toast with the result or the error. */
export function useAction() {
  const toast = useToast();
  return useCallback(
    async <T,>(fn: () => Promise<T>, ok?: string | ((r: T) => string)) => {
      try {
        const r = await fn();
        if (ok) toast(typeof ok === "function" ? ok(r) : ok);
        return r;
      } catch (e) {
        toast((e as Error).message, "err");
        return undefined;
      }
    },
    [toast],
  );
}

/** CSV import button: pick a file, send it to /api/import/<kind>, show what happened. */
export function CsvImport({ kind, label = "Import CSV", color }: { kind: "orders" | "expenses" | "inventory" | "partners"; label?: string; color?: string }) {
  const ref = useRef<HTMLInputElement>(null);
  const toast = useToast();
  const [result, setResult] = useState<{ added: number; updated: number; skipped: { row: number; reason: string }[] } | null>(null);
  const onFile = async (f?: File) => {
    if (!f) return;
    try {
      const r = await send("POST", `/import/${kind}`, await f.text(), true);
      setResult(r);
      toast(`Imported: ${r.added} new, ${r.updated} updated${r.skipped.length ? `, ${r.skipped.length} skipped` : ""}`);
    } catch (e) {
      toast((e as Error).message, "err");
    }
    if (ref.current) ref.current.value = "";
  };
  return (
    <>
      <input ref={ref} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
      <Btn color={color} onClick={() => ref.current?.click()}>
        ⇪ {label}
      </Btn>
      <a className="font-pixel text-[8px] uppercase text-dim underline hover:text-teal" href={`/api/templates/${kind}`}>
        template
      </a>
      <Modal open={!!result?.skipped.length} onClose={() => setResult(null)} title="Some rows were skipped">
        <ul className="space-y-1 text-[12px]">
          {result?.skipped.slice(0, 50).map((s, i) => (
            <li key={i}>
              <span className="text-amber">Row {s.row}:</span> {s.reason}
            </li>
          ))}
        </ul>
      </Modal>
    </>
  );
}
