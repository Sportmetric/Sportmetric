import { useRef, useState } from "react";
import { Btn, CsvImport, Modal, useAction, useToast } from "../components/ui";
import { send, useApi } from "../lib/api";
import type { ShellState } from "./types";
import { TelegramSetup } from "./TelegramSetup";
import { SocialSetup } from "./SocialSetup";

export function DataDock({ open, onClose, state }: { open: boolean; onClose: () => void; state: ShellState | null }) {
  const act = useAction();
  const toast = useToast();
  const file = useRef<HTMLInputElement>(null);
  const [confirm, setConfirm] = useState(false);
  const { data: integrations } = useApi<{ id: string; name: string; env: string[]; configured: boolean; canSync: boolean }[]>("/integrations");

  const importBackup = async (f?: File) => {
    if (!f) return;
    try {
      const r = await send("POST", "/import/backup", await f.text(), true);
      toast(`Imported: ${Object.entries(r.counts).map(([k, v]) => `${v} ${k}`).join(", ")}`);
    } catch (e) {
      toast((e as Error).message, "err");
    }
    if (file.current) file.current.value = "";
  };

  return (
    <Modal open={open} onClose={onClose} title="Data dock" wide>
      <div className="space-y-5 text-[12.5px]">
        <TelegramSetup />

        <SocialSetup />

        <section>
          <h4 className="mb-2 font-pixel text-[9px] text-teal">IMPORT CSV</h4>
          <p className="mb-2 text-dim">Download a template, fill it in (Excel or Google Sheets → Save as CSV), then import. Orders and products are matched by order number and SKU, so importing the same file twice won't duplicate them.</p>
          <div className="flex flex-wrap items-center gap-3">
            <CsvImport kind="orders" label="Orders" color="#FFB347" />
            <CsvImport kind="expenses" label="Expenses" color="#5CFF8A" />
            <CsvImport kind="inventory" label="Inventory" color="#3EF5C8" />
            <CsvImport kind="partners" label="Companies" color="#FF4FD8" />
          </div>
        </section>

        <section>
          <h4 className="mb-2 font-pixel text-[9px] text-pink">IMPORT FROM THE OLD CONTROL CENTER</h4>
          <p className="mb-2 text-dim">
            In the Innometrics Control Center go to <b>Settings → Export backup</b> and pick that JSON file here. It brings in products, stock, factory shipments, orders, expenses, partners and content. The file stays on
            this computer and is never committed to git.
          </p>
          <input ref={file} type="file" accept=".json,application/json" className="hidden" onChange={(e) => importBackup(e.target.files?.[0])} />
          <Btn color="#FF4FD8" onClick={() => file.current?.click()}>
            ⇪ Import backup (.json)
          </Btn>
        </section>

        <section>
          <h4 className="mb-2 font-pixel text-[9px] text-amber">DEMO DATA</h4>
          <p className="mb-2 text-dim">{state?.demoRows ? "Demo data is loaded (everything marked DEMO). Clear it before you start using your real numbers." : "No demo data loaded."}</p>
          <div className="flex flex-wrap gap-2">
            {!confirm ? (
              <Btn color="#FF5470" disabled={!state?.demoRows} onClick={() => setConfirm(true)}>
                ✕ Clear demo data
              </Btn>
            ) : (
              <>
                <Btn color="#FF5470" solid onClick={() => act(() => send("POST", "/demo/clear"), "Demo data cleared").then(() => setConfirm(false))}>
                  Yes, delete all demo rows
                </Btn>
                <Btn color="#9A93C9" onClick={() => setConfirm(false)}>
                  Cancel
                </Btn>
              </>
            )}
            <Btn color="#FFB347" onClick={() => act(() => send("POST", "/demo/load"), "Demo data reloaded")}>
              ↻ Reload demo data
            </Btn>
          </div>
          <p className="mt-1 text-[11px] text-dim">Only rows marked as demo are touched. Your imported and typed-in data is never deleted here.</p>
        </section>

        <section>
          <h4 className="mb-2 font-pixel text-[9px] text-blue">INTEGRATIONS</h4>
          <p className="mb-2 text-dim">Each one is a single file in <code>server/adapters/</code>. Keys go in <code>.env.local</code>.</p>
          <ul className="space-y-1.5">
            {integrations?.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 border border-white/10 bg-black/20 px-2 py-1.5">
                <span>
                  {i.name} <span className="text-[11px] text-dim">({i.env.join(", ")})</span>
                </span>
                <span className="flex items-center gap-2">
                  <span className={`font-pixel text-[8px] ${i.configured ? "text-green" : "text-dim"}`}>{i.configured ? "CONNECTED" : "NOT CONNECTED"}</span>
                  {i.canSync && (
                    <Btn color="#7AA8FF" disabled={!i.configured} onClick={() => act(() => send("POST", `/integrations/${i.id}/sync`), (r: any) => r.message)}>
                      Sync
                    </Btn>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Modal>
  );
}
