import { useMemo, useState } from "react";
import { config, type PostStatus } from "../../mission.config";
import { Badge, Btn, DemoTag, Empty, Field, Modal, Panel, StatCard, Tabs, useAction } from "../components/ui";
import { send, sendForm, useApi } from "../lib/api";
import { addDays, fmtDate, fmtDateShort, fmtNum, fmtPct, todayISO } from "../lib/format";
import type { ShellState } from "../shell/types";

interface Metric {
  id: string;
  date: string;
  views: number;
  likes: number;
  comments: number;
  saves: number;
  shares: number;
}
interface Post {
  id: string;
  platform: string;
  date: string | null;
  title: string;
  caption: string;
  status: PostStatus;
  productId: string | null;
  product: string | null;
  createdBy: string;
  isDemo: boolean;
  socialId: string | null;
  socialStatus: string | null;
  socialInfo: string | null;
  metrics: Metric[];
  latest: Metric | null;
}

const STATUS_COLOR: Record<PostStatus, string> = { idea: "#9A93C9", filming: "#FFB347", editing: "#B98BFF", scheduled: "#7AA8FF", posted: "#5CFF8A" };
const PLATFORM_COLOR: Record<string, string> = { Instagram: "#FF4FD8", TikTok: "#3EF5C8" };
const engagement = (m: Metric | null) => (m && m.views ? (m.likes + m.comments + m.saves + m.shares) / m.views : null);

export function ContentStudio(_: { state: ShellState | null }) {
  const { data } = useApi<{ posts: Post[]; products: { id: string; name: string }[] }>("/content");
  const [view, setView] = useState<"board" | "calendar" | "performance" | "radar">("board");
  const [edit, setEdit] = useState<Post | "new" | null>(null);
  const [log, setLog] = useState<Post | null>(null);
  const act = useAction();
  if (!data) return <Empty>Loading…</Empty>;
  const posted = data.posts.filter((p) => p.status === "posted");
  const last30 = posted.filter((p) => p.date && p.date >= addDays(todayISO(), -30));
  const views = last30.reduce((s, p) => s + (p.latest?.views ?? 0), 0);
  const avgEng = last30.length ? last30.reduce((s, p) => s + (engagement(p.latest) ?? 0), 0) / last30.length : null;
  const upcoming = data.posts.filter((p) => p.status === "scheduled" && p.date && p.date >= todayISO());

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 sm:gap-3 md:grid-cols-4">
        <StatCard label="Posted · 30 days" value={last30.length} sub={`${config.company.instagram} · TikTok`} color="purple" />
        <StatCard label="Views · 30 days" value={fmtNum(views)} sub="from your performance log" color="teal" />
        <StatCard label="Avg engagement" value={fmtPct(avgEng, 1)} sub="likes+comments+saves+shares / views" color="pink" />
        <StatCard label="Scheduled" value={upcoming.length} sub={upcoming[0] ? `next: ${fmtDateShort(upcoming[0].date)}` : "nothing scheduled"} color="blue" />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Tabs
          value={view}
          onChange={setView}
          options={[
            { id: "board", label: "Board", color: "#B98BFF" },
            { id: "calendar", label: "Calendar", color: "#B98BFF" },
            { id: "performance", label: "Performance", color: "#B98BFF" },
            { id: "radar", label: "📡 Radar", color: "#3EF5C8" },
          ]}
        />
        <Btn color="#B98BFF" solid onClick={() => setEdit("new")}>
          + New post
        </Btn>
      </div>

      {view === "board" && (
        <div className="-mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-2">
          {config.content.statuses.map((st) => {
            const list = data.posts.filter((p) => p.status === st).sort((a, b) => (st === "posted" ? (b.date ?? "").localeCompare(a.date ?? "") : 0));
            return (
              <div key={st} className="w-[240px] shrink-0 snap-start border-2 bg-black/20 xl:w-auto xl:min-w-0 xl:flex-1" style={{ borderColor: `${STATUS_COLOR[st]}55` }}>
                <div className="flex justify-between border-b-2 px-2 py-1.5 font-pixel text-[9px]" style={{ color: STATUS_COLOR[st], borderColor: `${STATUS_COLOR[st]}55` }}>
                  {st.toUpperCase()} <span className="text-dim">{list.length}</span>
                </div>
                <ul className="min-h-[100px] space-y-2 p-2">
                  {list.map((p) => (
                    <li key={p.id} className="cursor-pointer border border-white/10 bg-[#1a1050] p-2 hover:border-[#B98BFF]" onClick={() => setEdit(p)}>
                      <div className="flex items-center gap-1.5">
                        <Badge color={PLATFORM_COLOR[p.platform]}>{p.platform}</Badge>
                        {p.date && <span className="text-[10.5px] text-dim">{fmtDateShort(p.date)}</span>}
                        {p.createdBy === "storyteller" && <span className="font-pixel text-[7px] text-[#B98BFF]">STORYTELLER</span>}
                      </div>
                      <div className="mt-1 text-[12.5px] leading-snug">
                        {p.title}
                        <DemoTag on={p.isDemo} />
                      </div>
                      {p.product && <div className="text-[10.5px] text-dim">{p.product}</div>}
                      <SocialBadge p={p} />
                      {p.latest && (
                        <div className="mt-1 text-[10.5px] text-teal">
                          {fmtNum(p.latest.views)} views · {fmtPct(engagement(p.latest), 1)} eng.
                        </div>
                      )}
                      <div className="mt-1.5 flex justify-between" onClick={(e) => e.stopPropagation()}>
                        <StatusStep p={p} dir={-1} />
                        {st === "posted" && (
                          <button className="font-pixel text-[7.5px] uppercase text-teal" onClick={() => setLog(p)}>
                            + stats
                          </button>
                        )}
                        <StatusStep p={p} dir={1} />
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      )}

      {view === "calendar" && <Calendar posts={data.posts} onOpen={setEdit} />}
      {view === "radar" && <RadarPanel />}

      {view === "performance" && (
        <Panel title="Performance log" color="#3EF5C8">
          {posted.length === 0 ? (
            <Empty>No posted content yet</Empty>
          ) : (
            <div className="overflow-x-auto">
              <table className="grid-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Post</th>
                    <th className="text-right">Views</th>
                    <th className="text-right">Likes</th>
                    <th className="text-right">Comments</th>
                    <th className="text-right">Saves</th>
                    <th className="text-right">Shares</th>
                    <th className="text-right">Eng.</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {[...posted]
                    .sort((a, b) => (b.latest?.views ?? 0) - (a.latest?.views ?? 0))
                    .map((p) => (
                      <tr key={p.id}>
                        <td className="whitespace-nowrap">{fmtDateShort(p.date)}</td>
                        <td>
                          <Badge color={PLATFORM_COLOR[p.platform]}>{p.platform}</Badge> {p.title}
                        </td>
                        <td className="text-right font-bold">{fmtNum(p.latest?.views)}</td>
                        <td className="text-right">{fmtNum(p.latest?.likes)}</td>
                        <td className="text-right">{fmtNum(p.latest?.comments)}</td>
                        <td className="text-right">{fmtNum(p.latest?.saves)}</td>
                        <td className="text-right">{fmtNum(p.latest?.shares)}</td>
                        <td className="text-right text-teal">{fmtPct(engagement(p.latest), 1)}</td>
                        <td className="text-right">
                          <button className="font-pixel text-[7.5px] uppercase text-teal" onClick={() => setLog(p)}>
                            update
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="mt-2 text-[11px] text-dim">Type the numbers from Instagram/TikTok insights. Later the adapters in server/adapters/ can fill this in for you.</p>
        </Panel>
      )}

      {edit && <PostForm post={edit === "new" ? null : edit} products={data.products} onClose={() => setEdit(null)} onDelete={(p) => act(() => send("DELETE", `/posts/${p.id}`), "Post deleted").then(() => setEdit(null))} />}
      {log && <LogStats post={log} onClose={() => setLog(null)} />}
    </div>
  );
}

function StatusStep({ p, dir }: { p: Post; dir: 1 | -1 }) {
  const act = useAction();
  const s = config.content.statuses;
  const next = s[s.indexOf(p.status) + dir];
  return (
    <button
      className="font-pixel text-[9px] text-dim hover:text-ink disabled:opacity-20"
      disabled={!next}
      aria-label={dir > 0 ? "Next status" : "Previous status"}
      onClick={() => next && act(() => send("PATCH", `/posts/${p.id}`, { status: next, ...(next === "posted" && !p.date ? { date: todayISO() } : {}) }), `→ ${next}`)}
    >
      {dir > 0 ? "▶" : "◀"}
    </button>
  );
}

function Calendar({ posts, onOpen }: { posts: Post[]; onOpen: (p: Post) => void }) {
  const [offset, setOffset] = useState(0);
  const { days, label } = useMemo(() => {
    const now = new Date();
    const first = new Date(now.getFullYear(), now.getMonth() + offset, 1);
    const start = new Date(first);
    start.setDate(1 - ((first.getDay() + 6) % 7));
    const pad = (n: number) => String(n).padStart(2, "0");
    const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
    return {
      label: first.toLocaleDateString("en-GB", { month: "long", year: "numeric" }),
      days: Array.from({ length: 42 }, (_, i) => {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        return { iso: iso(d), inMonth: d.getMonth() === first.getMonth(), day: d.getDate() };
      }).filter((d, i, all) => all.slice(i - (i % 7), i - (i % 7) + 7).some((x) => x.inMonth)),
    };
  }, [offset]);
  const today = todayISO();
  return (
    <Panel
      title={label}
      color="#B98BFF"
      right={
        <>
          <Btn color="#B98BFF" onClick={() => setOffset((o) => o - 1)} aria-label="Previous month">
            ◀
          </Btn>
          <Btn color="#B98BFF" onClick={() => setOffset(0)}>
            Today
          </Btn>
          <Btn color="#B98BFF" onClick={() => setOffset((o) => o + 1)} aria-label="Next month">
            ▶
          </Btn>
        </>
      }
    >
      <div className="grid grid-cols-7 gap-1 text-[11px]">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
          <div key={d} className="pb-1 text-center font-pixel text-[8px] text-dim">
            {d}
          </div>
        ))}
        {days.map((d) => (
          <div key={d.iso} className={`min-h-[64px] border p-1 sm:min-h-[86px] ${d.inMonth ? "border-white/10 bg-black/20" : "border-transparent opacity-40"} ${d.iso === today ? "!border-pink" : ""}`}>
            <div className={`text-[10px] ${d.iso === today ? "text-pink" : "text-dim"}`}>{d.day}</div>
            {posts
              .filter((p) => p.date === d.iso)
              .map((p) => (
                <button key={p.id} onClick={() => onOpen(p)} className="mt-0.5 block w-full truncate px-1 text-left text-[10px]" style={{ background: `${STATUS_COLOR[p.status]}33`, borderLeft: `3px solid ${PLATFORM_COLOR[p.platform]}` }} title={p.title}>
                  {p.title}
                </button>
              ))}
          </div>
        ))}
      </div>
      <p className="mt-2 text-[11px] text-dim">Ideas without a date stay on the board. Left edge: pink = Instagram, teal = TikTok.</p>
    </Panel>
  );
}

function PostForm({ post, products, onClose, onDelete }: { post: Post | null; products: { id: string; name: string }[]; onClose: () => void; onDelete: (p: Post) => void }) {
  const act = useAction();
  const [f, setF] = useState({ platform: post?.platform ?? "Instagram", date: post?.date ?? "", title: post?.title ?? "", caption: post?.caption ?? "", status: post?.status ?? "idea", productId: post?.productId ?? "" });
  const save = async () => {
    const body = { ...f, date: f.date || null, productId: f.productId || null };
    if (await act(() => (post ? send("PATCH", `/posts/${post.id}`, body) : send("POST", "/posts", body)), "Saved")) onClose();
  };
  return (
    <Modal open onClose={onClose} title={post ? "Edit post" : "New post"}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Title / idea" className="col-span-2">
          <input className="input" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} autoFocus={!post} />
        </Field>
        <Field label="Platform">
          <select className="input" value={f.platform} onChange={(e) => setF({ ...f, platform: e.target.value })}>
            {config.content.platforms.map((p) => (
              <option key={p}>{p}</option>
            ))}
          </select>
        </Field>
        <Field label="Status">
          <select className="input" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as PostStatus })}>
            {config.content.statuses.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </Field>
        <Field label="Date">
          <input type="date" className="input" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
        </Field>
        <Field label="Product">
          <select className="input" value={f.productId} onChange={(e) => setF({ ...f, productId: e.target.value })}>
            <option value="">—</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Caption" className="col-span-2">
          <textarea className="input min-h-[90px]" value={f.caption} onChange={(e) => setF({ ...f, caption: e.target.value })} />
        </Field>
      </div>
      {post && <SendToSocial post={post} />}
      {post && post.metrics.length > 0 && (
        <div className="mt-3 text-[11px] text-dim">
          Stats logged {post.metrics.length}× · last {fmtDate(post.metrics[0].date)}: {fmtNum(post.metrics[0].views)} views
        </div>
      )}
      <div className="mt-4 flex justify-between">
        {post ? (
          <Btn color="#FF5470" onClick={() => confirm("Delete this post?") && onDelete(post)}>
            Delete
          </Btn>
        ) : (
          <span />
        )}
        <Btn color="#B98BFF" solid onClick={save} disabled={!f.title}>
          Save
        </Btn>
      </div>
    </Modal>
  );
}

function LogStats({ post, onClose }: { post: Post; onClose: () => void }) {
  const act = useAction();
  const l = post.latest;
  const [f, setF] = useState({ views: String(l?.views ?? ""), likes: String(l?.likes ?? ""), comments: String(l?.comments ?? ""), saves: String(l?.saves ?? ""), shares: String(l?.shares ?? "") });
  const save = async () => {
    if (await act(() => send("POST", `/posts/${post.id}/metrics`, f), "Stats saved")) onClose();
  };
  return (
    <Modal open onClose={onClose} title={`Stats · ${post.title}`}>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {(["views", "likes", "comments", "saves", "shares"] as const).map((k) => (
          <Field key={k} label={k}>
            <input className="input" inputMode="numeric" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
          </Field>
        ))}
      </div>
      <div className="mt-4 flex justify-end">
        <Btn color="#3EF5C8" solid onClick={save}>
          Save stats
        </Btn>
      </div>
    </Modal>
  );
}

const SOCIAL: Record<string, { label: string; color: string }> = {
  new: { label: "with the posting bot: caption coming", color: "#7AA8FF" },
  needs_platform: { label: "posting bot needs a platform", color: "#FFB347" },
  awaiting_approval: { label: "approve it in the posting bot", color: "#FFB347" },
  approved: { label: "approved, will post on time", color: "#3EF5C8" },
  published: { label: "published", color: "#5CFF8A" },
  failed: { label: "posting failed", color: "#FF5470" },
  rejected: { label: "rejected", color: "#9A93C9" },
};

function SocialBadge({ p }: { p: Post }) {
  if (!p.socialId) return null;
  const s = SOCIAL[p.socialStatus ?? "new"] ?? { label: p.socialStatus ?? "", color: "#9A93C9" };
  return (
    <div className="mt-1 font-pixel text-[7px] uppercase leading-relaxed" style={{ color: s.color }}>
      📤 {p.socialId} · {s.label}
    </div>
  );
}

/** Hand a post to the social posting bot, or show where it is in that bot's queue. */
function SendToSocial({ post }: { post: Post }) {
  const act = useAction();
  const { data: bot } = useApi<{ connected: boolean; username: string | null }>("/social");
  const [file, setFile] = useState<File | null>(null);
  const [targets, setTargets] = useState<string[]>([post.platform === "TikTok" ? "tiktok" : "instagram"]);
  const [caption, setCaption] = useState(post.caption);
  const [when, setWhen] = useState(post.date ? `${post.date}T19:00` : "");
  const [busy, setBusy] = useState(false);

  if (post.socialId) {
    const info = JSON.parse(post.socialInfo || "{}");
    const s = SOCIAL[post.socialStatus ?? "new"];
    return (
      <div className="mt-4 border-2 border-pink/40 bg-pink/5 p-3 text-[12px]">
        <div className="font-pixel text-[8px] text-pink">📤 SENT TO THE POSTING BOT AS {post.socialId}</div>
        <div className="mt-1" style={{ color: s?.color }}>
          {s?.label ?? post.socialStatus}
          {info.scheduledAt && ` · ${new Date(info.scheduledAt).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}`}
        </div>
        {Object.entries(info.platforms ?? {}).map(([k, v]: [string, any]) => (
          <div key={k} className="mt-1">
            {k}: {v.status}
            {v.url && (
              <a className="ml-2 text-teal underline" href={v.url} target="_blank" rel="noreferrer">
                open
              </a>
            )}
            {v.note && <span className="ml-2 text-dim">{v.note}</span>}
            {v.error && <span className="ml-2 text-red">{v.error}</span>}
          </div>
        ))}
        <p className="mt-1 text-[11px] text-dim">Approve, edit the caption or change the time in the posting bot's Telegram chat. This updates every 10 minutes.</p>
      </div>
    );
  }
  if (!bot?.connected)
    return <p className="mt-4 text-[11px] text-dim">📤 To post this to Instagram / TikTok, connect the posting bot in the Data dock.</p>;

  const toggle = (t: string) => setTargets((xs) => (xs.includes(t) ? xs.filter((x) => x !== t) : [...xs, t]));
  const tooBig = !!file && file.size > 20 * 1024 * 1024;
  const go = async () => {
    if (!file) return;
    const form = new FormData();
    form.set("video", file);
    form.set("targets", targets.join(","));
    form.set("caption", caption);
    form.set("title", post.title);
    form.set("when", when ? when.replace("T", " ") : "");
    setBusy(true);
    await act(() => sendForm<{ id: string }>(`/posts/${post.id}/send`, form), (r) => `Sent to the posting bot as ${r.id}. The draft arrives in its chat within the hour.`);
    setBusy(false);
  };
  return (
    <div className="mt-4 border-2 border-pink/40 p-3">
      <div className="mb-2 font-pixel text-[8px] text-pink">📤 SEND TO INSTAGRAM / TIKTOK</div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Video (max 20 MB)" className="sm:col-span-2">
          <input type="file" accept="video/*" className="input" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          {tooBig && <span className="text-[11px] text-red">Over 20 MB: export it smaller first.</span>}
        </Field>
        <Field label="Where">
          <div className="flex gap-3 pt-1 text-[12.5px]">
            {[
              ["instagram", "Instagram"],
              ["tiktok", "TikTok"],
            ].map(([id, label]) => (
              <label key={id} className="flex items-center gap-1.5">
                <input type="checkbox" checked={targets.includes(id)} onChange={() => toggle(id)} /> {label}
              </label>
            ))}
          </div>
        </Field>
        <Field label="Preferred time (optional)">
          <input type="datetime-local" className="input" value={when} onChange={(e) => setWhen(e.target.value)} />
        </Field>
        <Field label="Caption idea (the bot writes the final one)" className="sm:col-span-2">
          <textarea className="input min-h-[60px]" value={caption} onChange={(e) => setCaption(e.target.value)} />
        </Field>
      </div>
      <div className="mt-3 flex items-center justify-between gap-2">
        <span className="text-[11px] text-dim">Nothing is posted until you Approve in the posting bot's chat.</span>
        <Btn color="#FF4FD8" solid disabled={!file || tooBig || !targets.length || busy} onClick={go}>
          {busy ? "Sending…" : "📤 Send"}
        </Btn>
      </div>
    </div>
  );
}

interface RadarIdea {
  rank?: number;
  idea: string;
  hook?: string;
  why?: string;
  format?: string;
  onBoard: boolean;
}
interface RadarStory {
  id: string;
  title: string;
  status: string;
  scheduledAt: string | null;
  result: string | null;
  error: string | null;
  mode: string;
}

/** Ideas and story ads from the Innometrics Radar dashboard, as they travel through the posting bot's queue. */
function RadarPanel() {
  const { data } = useApi<{ connected: boolean; ideas: RadarIdea[]; ideasUpdatedAt: string | null; stories: RadarStory[]; checkedAt: string | null }>("/radar");
  const act = useAction();
  if (!data) return <Empty>Loading…</Empty>;
  if (!data.connected) return <Panel><Empty>Connect the posting bot in the Data dock to see the Radar here.</Empty></Panel>;
  const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "—");
  const add = (i: RadarIdea) =>
    act(
      () => send("POST", "/posts", { title: i.idea, caption: i.hook ?? "", platform: /tiktok/i.test(i.format ?? "") ? "TikTok" : "Instagram", status: "idea" }),
      "Added to the board as an idea",
    );
  return (
    <div className="grid gap-4 xl:grid-cols-[3fr_2fr]">
      <Panel
        title="This week's ideas from the Radar"
        color="#3EF5C8"
        right={
          <Btn color="#3EF5C8" onClick={() => act(() => send("POST", "/social/sync"), "Checked")}>
            ↻ Check now
          </Btn>
        }
      >
        {data.ideas.length === 0 ? (
          <Empty>No ideas yet. They arrive after the Radar's Monday scan (the posting bot copies them within the hour).</Empty>
        ) : (
          <ul className="space-y-2">
            {data.ideas.map((i, n) => (
              <li key={n} className="flex items-start justify-between gap-3 border border-white/10 bg-black/20 p-2.5">
                <div className="min-w-0">
                  <div className="text-[13px] font-bold">
                    <span className="mr-1 text-teal">#{i.rank ?? n + 1}</span> {i.idea}
                    {i.format && <span className="ml-2 font-pixel text-[7.5px] text-dim">{i.format}</span>}
                  </div>
                  {i.hook && <div className="text-[12px]">{i.hook}</div>}
                  {i.why && <div className="text-[11px] text-dim">Why: {i.why}</div>}
                </div>
                {i.onBoard ? (
                  <span className="shrink-0 font-pixel text-[8px] text-green">ON BOARD ✓</span>
                ) : (
                  <Btn color="#3EF5C8" onClick={() => add(i)} className="shrink-0">
                    + Board
                  </Btn>
                )}
              </li>
            ))}
          </ul>
        )}
        {data.ideasUpdatedAt && <p className="mt-2 text-[11px] text-dim">Updated {when(data.ideasUpdatedAt)}.</p>}
      </Panel>
      <Panel title="Instagram stories from the Radar" color="#FF4FD8">
        <p className="mb-2 text-[11px] text-dim">Ads you approve in the Radar go up as Instagram stories at the next story slot (12:30 or 18:30). Cancel or move one from the posting bot's chat.</p>
        {data.stories.length === 0 ? (
          <Empty>No Radar stories yet</Empty>
        ) : (
          <ul className="space-y-2 text-[12.5px]">
            {data.stories.map((s) => (
              <li key={s.id} className="border-l-4 bg-black/20 px-2 py-1.5" style={{ borderColor: s.status === "published" ? "#5CFF8A" : s.status === "failed" ? "#FF5470" : s.status === "rejected" ? "#9A93C9" : "#FFB347" }}>
                <div className="flex justify-between gap-2">
                  <b>{s.title || s.id}</b>
                  <span className="font-pixel text-[7.5px] uppercase text-dim">{s.status === "approved" ? "scheduled" : s.status}</span>
                </div>
                <div className="text-[11px] text-dim">
                  {s.id} · {when(s.scheduledAt)}
                  {s.result && ` · ${s.result}`}
                  {s.mode === "remind" && " · you post it (with music)"}
                </div>
                {s.error && <div className="text-[11px] text-red">{s.error}</div>}
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
