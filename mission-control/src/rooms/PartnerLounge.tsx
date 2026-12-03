import { useState } from "react";
import { config, type PartnerStage } from "../../mission.config";
import { Badge, Btn, CsvImport, DemoTag, Empty, Field, Modal, Panel, StatCard, useAction } from "../components/ui";
import { send, useApi } from "../lib/api";
import { addDays, fmtDate, fmtDateShort, fmtEur0, go, relativeDays, todayISO } from "../lib/nav";
import type { ShellState } from "../shell/types";

interface Note {
  id: string;
  date: string;
  kind: string;
  text: string;
}
interface Partner {
  id: string;
  name: string;
  type: string;
  stage: PartnerStage;
  city: string;
  contactName: string;
  email: string;
  phone: string;
  nextFollowUp: string | null;
  nextAction: string;
  isDemo: boolean;
  notes: Note[];
  revenue: number;
  orders: number;
  due: boolean;
}

const STAGE_COLOR: Record<string, string> = { Lead: "#9A93C9", Contacted: "#7AA8FF", Meeting: "#B98BFF", Proposal: "#FFB347", Won: "#5CFF8A", Lost: "#FF5470" };
const TYPE_COLOR: Record<string, string> = { Retailer: "#3EF5C8", Corporate: "#FF4FD8", Collaborator: "#B98BFF", Press: "#FFB347" };

export function PartnerLounge(_: { state: ShellState | null }) {
  const { data } = useApi<{ partners: Partner[]; drafts: { id: string; partnerId: string }[] }>("/partners");
  const act = useAction();
  const [open, setOpen] = useState<string | "new" | null>(null);
  const [type, setType] = useState("");
  if (!data) return <Empty>Loading…</Empty>;
  const today = todayISO();
  const partners = data.partners.filter((p) => !type || p.type === type);
  const due = data.partners.filter((p) => p.due);
  const selected = open && open !== "new" ? data.partners.find((p) => p.id === open) ?? null : null;
  const draftFor = new Set(data.drafts.map((d) => d.partnerId));
  const move = (p: Partner, dir: 1 | -1) => {
    const stages = config.partners.stages;
    const next = stages[stages.indexOf(p.stage) + dir];
    if (next) act(() => send("PATCH", `/partners/${p.id}`, { stage: next }), `${p.name} → ${next}`);
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-4">
        <StatCard label="Follow-ups due" value={due.length} sub={due.length ? "today or overdue" : "you're up to date"} color={due.length ? "pink" : "teal"} />
        <StatCard label="Open pipeline" value={data.partners.filter((p) => !["Won", "Lost"].includes(p.stage)).length} sub="Lead → Proposal" color="purple" />
        <StatCard label="Won partners" value={data.partners.filter((p) => p.stage === "Won").length} sub={`${fmtEur0(data.partners.reduce((s, p) => s + p.revenue, 0))} lifetime orders`} color="green" />
        <StatCard label="Proposals out" value={data.partners.filter((p) => p.stage === "Proposal").length} sub="waiting for an answer" color="amber" />
      </div>

      <Panel title={`Follow-ups due (${due.length})`} color="#FF4FD8">
        {due.length === 0 ? (
          <Empty>No follow-ups due. Nice.</Empty>
        ) : (
          <ul className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
            {due.map((p) => (
              <li key={p.id} className="border-l-4 bg-black/25 p-2" style={{ borderColor: p.nextFollowUp! < today ? "#FF5470" : "#FFB347" }}>
                <button className="w-full text-left" onClick={() => setOpen(p.id)}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold">{p.name}</span>
                    <span className={`font-pixel text-[8px] ${p.nextFollowUp! < today ? "text-red" : "text-amber"}`}>{relativeDays(p.nextFollowUp!)}</span>
                  </div>
                  <div className="text-[12px] text-dim">{p.nextAction || "Follow up"}</div>
                </button>
                {draftFor.has(p.id) && (
                  <button className="mt-1 font-pixel text-[8px] uppercase text-pink" onClick={() => go("approvals")}>
                    ✉ Diplomat drafted an email →
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Panel
        title="Pipeline"
        color="#B98BFF"
        right={
          <>
            <select className="input !w-auto !py-1 text-[12px]" value={type} onChange={(e) => setType(e.target.value)} aria-label="Filter by type">
              <option value="">All types</option>
              {config.partners.types.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </select>
            <Btn color="#FF4FD8" solid onClick={() => setOpen("new")}>
              + Add partner
            </Btn>
            <CsvImport kind="partners" label="Import companies" color="#FF4FD8" />
          </>
        }
      >
        <div className="-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-2">
          {config.partners.stages.map((stage) => {
            const list = partners.filter((p) => p.stage === stage);
            return (
              <div key={stage} className="w-[230px] shrink-0 snap-start border-2 bg-black/20 xl:w-auto xl:min-w-0 xl:flex-1" style={{ borderColor: `${STAGE_COLOR[stage]}55` }}>
                <div className="flex items-center justify-between border-b-2 px-2 py-1.5 font-pixel text-[9px]" style={{ color: STAGE_COLOR[stage], borderColor: `${STAGE_COLOR[stage]}55` }}>
                  {stage.toUpperCase()} <span className="text-dim">{list.length}</span>
                </div>
                <ul className="min-h-[90px] space-y-2 p-2">
                  {list.map((p) => (
                    <li key={p.id} className="cursor-pointer border border-white/10 bg-[#1a1050] p-2 transition hover:border-pink/60" onClick={() => setOpen(p.id)}>
                      <div className="text-[12.5px] font-bold leading-tight">
                        {p.name}
                        <DemoTag on={p.isDemo} />
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1">
                        <Badge color={TYPE_COLOR[p.type]}>{p.type}</Badge>
                        {p.city && <span className="text-[10.5px] text-dim">{p.city}</span>}
                      </div>
                      {p.nextFollowUp && stage !== "Lost" && (
                        <div className={`mt-1 text-[11px] ${p.due ? "text-red" : "text-dim"}`}>
                          ⏰ {fmtDateShort(p.nextFollowUp)} · {p.nextAction || "follow up"}
                        </div>
                      )}
                      <div className="mt-1.5 flex justify-between" onClick={(e) => e.stopPropagation()}>
                        <button className="font-pixel text-[9px] text-dim hover:text-ink disabled:opacity-20" disabled={stage === "Lead"} onClick={() => move(p, -1)} aria-label="Move back a stage">
                          ◀
                        </button>
                        <button className="font-pixel text-[9px] text-dim hover:text-ink disabled:opacity-20" disabled={stage === "Lost"} onClick={() => move(p, 1)} aria-label="Move forward a stage">
                          ▶
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </Panel>

      {open === "new" && <PartnerForm onClose={() => setOpen(null)} />}
      {selected && <PartnerDetail p={selected} hasDraft={draftFor.has(selected.id)} onClose={() => setOpen(null)} />}
    </div>
  );
}

function PartnerForm({ onClose }: { onClose: () => void }) {
  const act = useAction();
  const [f, setF] = useState({ name: "", type: "Retailer", stage: "Lead", city: "", contactName: "", email: "", phone: "", nextFollowUp: addDays(todayISO(), 3), nextAction: "" });
  const save = async () => {
    if (await act(() => send("POST", "/partners", f), "Partner added")) onClose();
  };
  return (
    <Modal open onClose={onClose} title="Add partner">
      <PartnerFields f={f} setF={setF} />
      <div className="mt-4 flex justify-end">
        <Btn color="#FF4FD8" solid onClick={save} disabled={!f.name}>
          Save
        </Btn>
      </div>
    </Modal>
  );
}

function PartnerFields({ f, setF }: { f: Record<string, string>; setF: (f: any) => void }) {
  const input = (k: string, label: string, cls = "", type = "text") => (
    <Field label={label} className={cls}>
      <input type={type} className="input" value={f[k] ?? ""} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
    </Field>
  );
  return (
    <div className="grid grid-cols-2 gap-3">
      {input("name", "Name", "col-span-2")}
      <Field label="Type">
        <select className="input" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>
          {config.partners.types.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </Field>
      <Field label="Stage">
        <select className="input" value={f.stage} onChange={(e) => setF({ ...f, stage: e.target.value })}>
          {config.partners.stages.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
      </Field>
      {input("contactName", "Contact person")}
      {input("city", "City")}
      {input("email", "Email", "", "email")}
      {input("phone", "Phone", "", "tel")}
      {input("nextFollowUp", "Next follow-up", "", "date")}
      {input("nextAction", "Next action")}
    </div>
  );
}

function PartnerDetail({ p, hasDraft, onClose }: { p: Partner; hasDraft: boolean; onClose: () => void }) {
  const act = useAction();
  const [f, setF] = useState<Record<string, string>>({ name: p.name, type: p.type, stage: p.stage, city: p.city, contactName: p.contactName, email: p.email, phone: p.phone, nextFollowUp: p.nextFollowUp ?? "", nextAction: p.nextAction });
  const [note, setNote] = useState("");
  const [kind, setKind] = useState("note");
  const save = () => act(() => send("PATCH", `/partners/${p.id}`, f), "Saved");
  const addNote = async () => {
    if (await act(() => send("POST", `/partners/${p.id}/notes`, { text: note, kind }), "Note added")) setNote("");
  };
  return (
    <Modal open onClose={onClose} title={p.name} wide>
      <div className="grid gap-5 md:grid-cols-2">
        <div>
          <PartnerFields f={f} setF={setF} />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {[3, 7, 14].map((d) => (
              <button key={d} className="border border-white/20 px-1.5 py-0.5 text-[11px] text-dim hover:text-ink" onClick={() => setF({ ...f, nextFollowUp: addDays(todayISO(), d) })}>
                follow up in {d}d
              </button>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap justify-between gap-2">
            <Btn color="#FF5470" onClick={() => confirm(`Delete ${p.name} and all notes?`) && act(() => send("DELETE", `/partners/${p.id}`), "Deleted").then(onClose)}>
              Delete
            </Btn>
            <Btn color="#FF4FD8" solid onClick={save}>
              Save changes
            </Btn>
          </div>
          {(p.orders > 0 || hasDraft) && (
            <div className="mt-3 space-y-1 text-[12px] text-dim">
              {p.orders > 0 && (
                <div>
                  {p.orders} orders · {fmtEur0(p.revenue)} total
                </div>
              )}
              {hasDraft && (
                <button className="font-pixel text-[8px] uppercase text-pink" onClick={() => go("approvals")}>
                  ✉ A follow-up email draft is waiting in Approvals →
                </button>
              )}
            </div>
          )}
        </div>
        <div>
          <div className="mb-2 font-pixel text-[8px] uppercase text-dim">Notes & history</div>
          <div className="mb-3 flex gap-2">
            <select className="input !w-[92px]" value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Note type">
              {["note", "call", "email", "meeting"].map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
            <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="What happened?" onKeyDown={(e) => e.key === "Enter" && note && addNote()} />
            <Btn color="#3EF5C8" onClick={addNote} disabled={!note}>
              Add
            </Btn>
          </div>
          <ul className="max-h-[340px] space-y-2 overflow-y-auto">
            {p.notes.length === 0 && <li className="text-[12px] text-dim">No notes yet.</li>}
            {p.notes.map((n) => (
              <li key={n.id} className="border-l-2 border-teal/50 pl-2 text-[12px]">
                <div className="text-[10.5px] text-dim">
                  {fmtDate(n.date)} · <span className="uppercase">{n.kind}</span>
                </div>
                {n.text}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Modal>
  );
}
