import { useState } from "react";
import { categoryLabel, config } from "../../mission.config";
import { Badge, Btn, Empty, Field, Panel, Tabs, useAction, useToast } from "../components/ui";
import { send, useApi } from "../lib/api";
import { timeAgo } from "../lib/format";
import { CrewSprite } from "../station/Crew";
import type { ShellState } from "../shell/types";

interface Approval {
  id: string;
  agent: string;
  kind: string;
  title: string;
  body: string;
  payload: Record<string, any>;
  status: "pending" | "approved" | "declined" | "revision" | "superseded";
  note: string;
  version: number;
  createdAt: string;
  decidedAt: string | null;
  isDemo: boolean;
}

const KIND: Record<string, { label: string; color: string }> = {
  outreach: { label: "Intro email", color: "#FFE07A" },
  email: { label: "Draft email", color: "#FF4FD8" },
  reorder: { label: "Reorder", color: "#3EF5C8" },
  caption: { label: "Post idea", color: "#B98BFF" },
  expense_category: { label: "Expense category", color: "#FFB347" },
  expense_flag: { label: "Unusual expense", color: "#FF5470" },
  summary: { label: "Weekly summary", color: "#7AA8FF" },
};

export function Approvals({ state }: { state: ShellState | null }) {
  const [status, setStatus] = useState<"pending" | "revision" | "approved" | "declined" | "all">("pending");
  const [agent, setAgent] = useState("");
  const { data } = useApi<{ items: Approval[]; counts: Record<string, number> }>(`/approvals?status=${status}`);
  const act = useAction();
  const items = (data?.items ?? []).filter((a) => (!agent || a.agent === agent) && (status === "all" || a.status !== "superseded"));
  const runAll = async () => {
    let added = 0;
    for (const c of state?.crew ?? []) {
      const r = await act(() => send<{ added: number }>("POST", `/agents/${c.id}/run`));
      added += r?.added ?? 0;
    }
    return added;
  };
  const toast = useToast();

  return (
    <div className="space-y-4">
      <div className="panel flex flex-wrap items-center gap-3 p-3" style={{ "--line": "#5CFF8A88" } as React.CSSProperties}>
        <span className="font-pixel text-[9px] text-green">SAFETY</span>
        <span className="text-[12.5px]">Agents only prepare drafts. Nothing is ever sent, posted or ordered automatically. Approve only changes things inside this app.</span>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          value={status}
          onChange={setStatus}
          options={[
            { id: "pending", label: `Waiting ${data?.counts.pending ?? 0}`, color: "#FFB347" },
            { id: "revision", label: `Sent back ${data?.counts.revision ?? 0}`, color: "#FF4FD8" },
            { id: "approved", label: `Approved ${data?.counts.approved ?? 0}`, color: "#5CFF8A" },
            { id: "declined", label: `Declined ${data?.counts.declined ?? 0}`, color: "#FF5470" },
            { id: "all", label: "All", color: "#9A93C9" },
          ]}
        />
        <Btn color="#3EF5C8" onClick={async () => toast(`Crew ran: ${await runAll()} new drafts`)}>
          ▶ Run all agents now
        </Btn>
      </div>

      <div className="flex flex-wrap gap-2">
        <button onClick={() => setAgent("")} className={`border px-2 py-1 font-pixel text-[8px] ${agent ? "border-white/20 text-dim" : "border-ink text-ink"}`}>
          ALL CREW
        </button>
        {state?.crew.map((c) => (
          <button key={c.id} onClick={() => setAgent(c.id === agent ? "" : c.id)} className="flex items-center gap-1.5 border px-2 py-1 font-pixel text-[8px]" style={{ borderColor: agent === c.id ? c.color : "#ffffff22", color: c.color }}>
            <CrewSprite who={c.id} color={c.color} pose="idle" scale={1} />
            {c.name.toUpperCase()} {c.pending > 0 && <span className="text-amber">{c.pending}</span>}
          </button>
        ))}
      </div>

      {!data ? (
        <Empty>Loading…</Empty>
      ) : items.length === 0 ? (
        <Panel>
          <Empty>{status === "pending" ? "Queue empty. The crew has nothing for you right now." : "Nothing here"}</Empty>
        </Panel>
      ) : (
        <div className="grid gap-3 xl:grid-cols-2">
          {items.map((a) => (
            <ApprovalCard key={a.id + a.status} a={a} color={state?.crew.find((c) => c.id === a.agent)?.color ?? "#9A93C9"} />
          ))}
        </div>
      )}
    </div>
  );
}

function ApprovalCard({ a, color }: { a: Approval; color: string }) {
  const act = useAction();
  const [body, setBody] = useState(a.body);
  const [payload, setPayload] = useState<Record<string, any>>(a.payload);
  const [note, setNote] = useState(a.note);
  const [showNote, setShowNote] = useState(false);
  const open = a.status === "pending" || a.status === "revision";
  const kind = KIND[a.kind] ?? { label: a.kind, color: "#9A93C9" };
  const isEmail = a.kind === "email" || a.kind === "outreach";
  const editableBody = open && isEmail;
  const approve = () =>
    act(
      () => send<{ message: string }>("POST", `/approvals/${a.id}/approve`, { note, body: editableBody ? body : undefined, payload }),
      (r) => `Approved. ${r.message}`,
    );
  const declineIt = () => act(() => send<{ message: string }>("POST", `/approvals/${a.id}/decline`, { note }), (r) => r.message);
  const revise = () => {
    if (!showNote) return setShowNote(true);
    act(() => send<{ message: string }>("POST", `/approvals/${a.id}/revise`, { note }), (r) => r.message);
  };
  const mailto = `mailto:${encodeURIComponent(payload.to ?? "")}?subject=${encodeURIComponent(payload.subject ?? "")}&body=${encodeURIComponent(body)}`;

  return (
    <article className="panel fade-in flex flex-col p-3" style={{ "--line": `${color}88` } as React.CSSProperties}>
      <header className="mb-2 flex items-start gap-2.5">
        <div className="mt-0.5 shrink-0 border border-white/10 bg-black/30 p-1">
          <CrewSprite who={a.agent} color={color} pose="idle" scale={2} />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-pixel text-[8.5px] capitalize" style={{ color }}>
              {a.agent}
            </span>
            <Badge color={kind.color}>{kind.label}</Badge>
            {a.version > 1 && <Badge color="#FF4FD8">v{a.version}</Badge>}
            {a.isDemo && <Badge>demo</Badge>}
            {a.status !== "pending" && <Badge color={a.status === "approved" ? "#5CFF8A" : a.status === "declined" ? "#FF5470" : a.status === "revision" ? "#FF4FD8" : "#9A93C9"}>{a.status === "revision" ? "sent back" : a.status}</Badge>}
          </div>
          <h4 className="mt-1 text-[13.5px] font-bold leading-snug">{a.title}</h4>
          <div className="text-[10.5px] text-dim">
            {timeAgo(a.createdAt)}
            {a.decidedAt && ` · decided ${timeAgo(a.decidedAt)}`}
          </div>
        </div>
      </header>

      {isEmail && (
        <div className="mb-2 grid grid-cols-[52px_1fr] items-center gap-x-2 gap-y-1 text-[12px]">
          <span className="text-dim">To</span>
          {open ? <input className="input !py-1" value={payload.to ?? ""} placeholder="add the email address" onChange={(e) => setPayload({ ...payload, to: e.target.value })} /> : <span>{payload.to || "—"}</span>}
          <span className="text-dim">Subject</span>
          {open ? <input className="input !py-1" value={payload.subject ?? ""} onChange={(e) => setPayload({ ...payload, subject: e.target.value })} /> : <span>{payload.subject}</span>}
        </div>
      )}

      {editableBody ? (
        <textarea className="input min-h-[190px] flex-1 font-mono text-[12.5px] leading-relaxed" value={body} onChange={(e) => setBody(e.target.value)} aria-label="Email text" />
      ) : (
        <pre className="flex-1 whitespace-pre-wrap border border-white/10 bg-black/25 p-2.5 font-mono text-[12.5px] leading-relaxed">{a.body}</pre>
      )}

      {open && a.kind === "expense_category" && (
        <Field label="Category to save" className="mt-2">
          <select className="input" value={payload.category} onChange={(e) => setPayload({ ...payload, category: e.target.value })}>
            {config.expenseCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </Field>
      )}
      {open && a.kind === "reorder" && (
        <Field label="Units to put on the draft factory order" className="mt-2">
          <input className="input" inputMode="numeric" value={payload.qty} onChange={(e) => setPayload({ ...payload, qty: e.target.value })} />
        </Field>
      )}

      {a.note && !showNote && (
        <div className="mt-2 border-l-2 border-pink pl-2 text-[11.5px] text-dim">
          Your note: <span className="text-ink">{a.note}</span>
        </div>
      )}

      {open && (
        <>
          {showNote ? (
            <Field label="Note for the agent (optional)" className="mt-2">
              <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. shorter, mention the 26-unit discount" autoFocus />
            </Field>
          ) : (
            <button className="mt-2 self-start font-pixel text-[8px] uppercase text-dim hover:text-ink" onClick={() => setShowNote(true)}>
              + add a note
            </button>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <Btn color="#5CFF8A" solid onClick={approve}>
              ✓ Approve
            </Btn>
            <Btn color="#FFB347" onClick={revise}>
              ↺ Request revision
            </Btn>
            <Btn color="#FF5470" onClick={declineIt}>
              ✕ Decline
            </Btn>
          </div>
        </>
      )}

      {a.status === "approved" && isEmail && (
        <div className="mt-3 flex flex-wrap gap-2">
          <a className="btn" style={{ "--c": "#FF4FD8" } as React.CSSProperties} href={mailto}>
            ✉ Open in my mail app
          </a>
          <Btn color="#9A93C9" onClick={() => navigator.clipboard?.writeText(a.body)}>
            Copy text
          </Btn>
        </div>
      )}
      {a.status === "approved" && a.kind === "expense_category" && <div className="mt-2 text-[11px] text-green">Saved as {categoryLabel(a.payload.category)}</div>}
    </article>
  );
}
