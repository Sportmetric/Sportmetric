"use client";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import { demoText, PLACES, type Intent, type Place } from "@/content/demo";

type Answer = { text: string; card?: string; soon?: boolean };
type Toast = { title: string; sub?: string };

const ATTRACT_AFTER_MS = 40_000; // kiosk: start the self-running demo after 40 s without touches
const ATTRACT_STEP_MS = 7_500;
const ATTRACT_SCRIPT: Intent[] = ["look", "photo", "beach", "music", "dinner", "stop", "book", "video", "weather"];

export function GlassesDemo({ lang = "en", kiosk = false, hotel }: { lang?: "en" | "el"; kiosk?: boolean; hotel?: string }) {
  const d = demoText[lang];
  const hotelName = hotel?.trim() || d.defaultHotel;
  const fill = useCallback((s: string) => s.replaceAll("{hotel}", hotelName), [hotelName]);
  const tag = hotel?.trim() ? hotel.replace(/\s+/g, "") : "YourHotel";

  const [place, setPlace] = useState<Place>("santorini");
  const [utterance, setUtterance] = useState("");
  const [phase, setPhase] = useState<"idle" | "listening" | "thinking">("idle");
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [typed, setTyped] = useState("");
  const [flash, setFlash] = useState(false);
  const [rec, setRec] = useState<number | null>(null);
  const [music, setMusic] = useState(false);
  const [gallery, setGallery] = useState(0);
  const [toast, setToast] = useState<Toast | null>(null);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [attract, setAttract] = useState(false);
  const [clock, setClock] = useState("");
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const later = (fn: () => void, ms: number) => timers.current.push(setTimeout(fn, ms));
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  // Clock in the HUD
  useEffect(() => {
    const tick = () => setClock(new Date().toLocaleTimeString(lang === "el" ? "el-GR" : "en-GB", { hour: "2-digit", minute: "2-digit", hour12: false }));
    tick();
    const i = setInterval(tick, 15_000);
    return () => clearInterval(i);
  }, [lang]);

  // Typewriter effect for answers
  useEffect(() => {
    if (!answer) return setTyped("");
    let i = 0;
    setTyped("");
    const id = setInterval(() => {
      i += 2;
      setTyped(answer.text.slice(0, i));
      if (i >= answer.text.length) clearInterval(id);
    }, 22);
    return () => clearInterval(id);
  }, [answer]);

  // Recording timer
  useEffect(() => {
    if (rec === null) return;
    if (rec >= 6) {
      setRec(null);
      setGallery((g) => g + 1);
      showToast({ title: d.videoSaved, sub: "0:06 · 4K" });
      setBusy(false);
      return;
    }
    const id = setTimeout(() => setRec((r) => (r === null ? null : r + 1)), 1000);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rec]);

  function showToast(t: Toast) {
    setToast(t);
    later(() => setToast(null), 3200);
  }

  function detect(text: string): Intent {
    const q = text.toLowerCase();
    for (const [intent, words] of Object.entries(d.keywords)) {
      if (words.some((w) => q.includes(w))) return intent as Intent;
    }
    return "unknown";
  }

  function run(intent: Intent, spoken: string) {
    if (busy) return;
    setBusy(true);
    setUtterance(spoken);
    setAnswer(null);
    setPhase("listening");

    later(() => {
      if (intent === "photo") {
        setPhase("idle");
        setFlash(true);
        later(() => setFlash(false), 350);
        setGallery((g) => g + 1);
        showToast({ title: d.photoSaved, sub: d.photoTag.replace("{hotel}", tag) });
        later(() => setBusy(false), 900);
      } else if (intent === "video") {
        setPhase("idle");
        setRec(0);
      } else if (intent === "music") {
        setPhase("idle");
        setMusic(true);
        later(() => setBusy(false), 600);
      } else if (intent === "stop") {
        setPhase("idle");
        setMusic(false);
        setRec(null);
        showToast({ title: d.musicStopped });
        later(() => setBusy(false), 600);
      } else {
        setPhase("thinking");
        later(() => {
          setPhase("idle");
          if (intent === "book") setAnswer({ text: fill(d.book), soon: true });
          else if (intent === "unknown") setAnswer({ text: d.unknown });
          else {
            const a = d.answers[place][intent];
            setAnswer({ text: fill(a.text), card: a.card });
          }
          later(() => setBusy(false), 700);
        }, 900);
      }
    }, 900);
  }

  function reset() {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setAnswer(null);
    setUtterance("");
    setPhase("idle");
    setRec(null);
    setMusic(false);
    setGallery(0);
    setToast(null);
    setBusy(false);
  }

  // ---- Kiosk "attract mode": runs by itself when nobody touches the tablet ----
  const lastTouch = useRef(Date.now());
  const step = useRef(0);
  useEffect(() => {
    if (!kiosk) return;
    const touch = () => {
      lastTouch.current = Date.now();
      setAttract(false);
    };
    window.addEventListener("pointerdown", touch);
    window.addEventListener("keydown", touch);
    const id = setInterval(() => {
      if (Date.now() - lastTouch.current > ATTRACT_AFTER_MS) setAttract(true);
    }, 2000);
    return () => {
      window.removeEventListener("pointerdown", touch);
      window.removeEventListener("keydown", touch);
      clearInterval(id);
    };
  }, [kiosk]);

  const runRef = useRef(run);
  runRef.current = run;
  useEffect(() => {
    if (!attract) return;
    const go = () => {
      const intent = ATTRACT_SCRIPT[step.current % ATTRACT_SCRIPT.length];
      if (step.current % ATTRACT_SCRIPT.length === 0 && step.current > 0) {
        setPlace((p) => PLACES[(PLACES.findIndex((x) => x.id === p) + 1) % PLACES.length].id);
      }
      step.current++;
      const label = d.commands.find((c) => c.intent === intent)?.label ?? (intent === "stop" ? (lang === "el" ? "Σταμάτα τη μουσική" : "Stop the music") : "What's the weather like?");
      runRef.current(intent, label);
    };
    go();
    const id = setInterval(go, ATTRACT_STEP_MS);
    return () => clearInterval(id);
  }, [attract, d, lang]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text) return;
    run(detect(text), text);
    setInput("");
  }

  const placeObj = PLACES.find((p) => p.id === place)!;

  return (
    <div lang={lang} className={kiosk ? "flex min-h-0 flex-1 flex-col" : ""}>
      {/* Destination picker */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 rounded-full bg-navy-900/5 p-1">
          {PLACES.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setPlace(p.id);
                setAnswer(null);
              }}
              className={`rounded-full font-medium transition ${kiosk ? "px-6 py-3 text-base" : "px-4 py-2 text-sm"} ${
                place === p.id ? "bg-white text-navy-900 shadow" : "text-navy-900/60 hover:text-navy-900"
              }`}
            >
              {d.placeNames[p.id]}
            </button>
          ))}
        </div>
        <button type="button" onClick={reset} className="text-sm text-navy-900/50 underline-offset-4 hover:text-plum-600 hover:underline">
          {d.reset}
        </button>
      </div>

      <div className={kiosk ? "mt-4 flex min-h-0 flex-1 flex-col gap-6 lg:flex-row" : ""}>
      {/* The view through the glasses */}
      <div className={`relative overflow-hidden rounded-[2rem] bg-navy-950 p-[3px] shadow-[0_40px_100px_-40px_rgba(42,18,96,0.8)] ${kiosk ? "flex min-h-0 flex-1 flex-col" : "mt-4"}`}>
        <div className="absolute inset-0 bg-brand" />
        <div className={`relative overflow-hidden rounded-[calc(2rem-3px)] ${kiosk ? "min-h-[48svh] flex-1" : "aspect-[4/5] sm:aspect-[16/10]"}`}>
          {PLACES.map((p) => (
            <Image
              key={p.id}
              src={p.image}
              alt=""
              fill
              sizes={kiosk ? "100vw" : "(min-width:1024px) 1000px, 100vw"}
              className={`object-cover transition-opacity duration-700 ${p.id === placeObj.id ? "opacity-100" : "opacity-0"}`}
            />
          ))}
          {/* lens vignette */}
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_55%,rgba(7,10,36,0.55)_100%)]" />

          {/* top bar HUD */}
          <div className="absolute inset-x-0 top-0 flex items-center justify-between p-4 text-[11px] font-semibold uppercase tracking-[0.18em] text-white sm:p-6">
            <span className="rounded-full bg-black/30 px-3 py-1 backdrop-blur">{d.simulation} · {d.placeNames[place]}</span>
            <span className="flex items-center gap-3 rounded-full bg-black/30 px-3 py-1 backdrop-blur">
              {music && <span title={d.nowPlaying}>♪</span>}
              {clock}
              <svg width="22" height="11" viewBox="0 0 22 11" fill="none" aria-hidden>
                <rect x="0.5" y="0.5" width="18" height="10" rx="2.5" stroke="white" />
                <rect x="2" y="2" width="12" height="7" rx="1.5" fill="white" />
                <rect x="19.5" y="3.5" width="2" height="4" rx="1" fill="white" />
              </svg>
            </span>
          </div>

          {/* REC indicator */}
          {rec !== null && (
            <div className="absolute left-1/2 top-16 flex -translate-x-1/2 items-center gap-2 rounded-full bg-black/45 px-4 py-1.5 text-sm font-semibold text-white backdrop-blur sm:top-20">
              <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-500" />
              {d.recording} 0:0{rec}
            </div>
          )}

          {/* Answer panel (like a heads-up display) */}
          {answer && (
            <div className={`absolute right-4 top-16 max-w-[min(26rem,calc(100%-2rem))] animate-[fadeUp_.4s_ease-out_both] rounded-2xl border border-white/20 bg-navy-950/55 p-4 text-white backdrop-blur-xl sm:right-6 sm:top-20 sm:p-5 ${kiosk ? "sm:max-w-[32rem]" : ""}`}>
              <div className="mb-2 flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-violet-200">
                <span className="h-1.5 w-1.5 rounded-full bg-violet-300" /> AI
                {answer.soon && <span className="rounded-full bg-amber-300 px-2 py-0.5 text-[9px] text-navy-950">{d.comingSoon}</span>}
              </div>
              <p className={`leading-snug ${kiosk ? "text-lg" : "text-[15px]"}`}>
                {typed}
                {typed.length < answer.text.length && <span className="ml-0.5 inline-block h-4 w-px translate-y-0.5 animate-pulse bg-white" />}
              </p>
              {answer.card && typed.length >= answer.text.length && (
                <p className="mt-3 inline-block rounded-lg bg-white/15 px-3 py-1.5 text-xs font-semibold tracking-wide">{answer.card}</p>
              )}
            </div>
          )}

          {/* What the guest said + listening animation */}
          {(utterance || phase !== "idle") && (
            <div className="absolute inset-x-0 bottom-20 flex flex-col items-center gap-3 px-4 sm:bottom-24">
              {phase !== "idle" && (
                <div className="flex items-center gap-2 rounded-full bg-black/40 px-4 py-2 text-xs font-semibold uppercase tracking-[0.18em] text-white backdrop-blur">
                  <span className="flex h-4 items-end gap-[3px]">
                    {[0, 1, 2, 3, 4].map((i) => (
                      <span key={i} className="w-[3px] animate-[eq_0.9s_ease-in-out_infinite] rounded-full bg-violet-200" style={{ animationDelay: `${i * 0.12}s` }} />
                    ))}
                  </span>
                  {phase === "listening" ? d.listening : d.thinking}
                </div>
              )}
              {utterance && (
                <p className={`max-w-xl rounded-2xl bg-white/90 px-4 py-2 text-center text-navy-900 shadow-lg ${kiosk ? "text-lg" : "text-sm"}`}>
                  <span className="mr-2 text-[10px] font-bold uppercase tracking-[0.18em] text-plum-600">{d.you}</span>“{utterance}”
                </p>
              )}
            </div>
          )}

          {/* Gallery counter */}
          {gallery > 0 && (
            <div className="absolute bottom-4 left-4 flex items-center gap-3 rounded-2xl bg-black/40 p-2 pr-4 text-white backdrop-blur sm:bottom-6 sm:left-6">
              <span key={gallery} className="relative block h-10 w-10 animate-[pop_.5s_ease-out] overflow-hidden rounded-lg ring-2 ring-white">
                <Image src={placeObj.image} alt="" fill sizes="40px" className="object-cover" />
              </span>
              <span className="text-xs font-semibold uppercase tracking-[0.14em]">
                {d.gallery} · {gallery}
              </span>
            </div>
          )}

          {/* Music player */}
          {music && (
            <div className="absolute bottom-4 right-4 flex animate-[fadeUp_.4s_ease-out_both] items-center gap-3 rounded-2xl bg-black/45 p-3 pr-5 text-white backdrop-blur sm:bottom-6 sm:right-6">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand">
                <span className="flex h-4 items-end gap-[3px]">
                  {[0, 1, 2, 3].map((i) => (
                    <span key={i} className="w-[3px] animate-[eq_0.8s_ease-in-out_infinite] rounded-full bg-white" style={{ animationDelay: `${i * 0.15}s` }} />
                  ))}
                </span>
              </span>
              <span className="leading-tight">
                <span className="block text-[10px] uppercase tracking-[0.18em] text-white/60">{d.nowPlaying}</span>
                <span className="block text-sm font-semibold">{d.track}</span>
                <span className="block text-xs text-white/60">{fill(d.artist)}</span>
              </span>
            </div>
          )}

          {/* Toast */}
          {toast && (
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 animate-[pop_.4s_ease-out] rounded-2xl bg-white/95 px-6 py-4 text-center text-navy-900 shadow-2xl">
              <p className="font-semibold">✓ {toast.title}</p>
              {toast.sub && <p className="mt-1 text-sm text-plum-600">{toast.sub}</p>}
            </div>
          )}

          {/* Shutter flash */}
          <div className={`pointer-events-none absolute inset-0 bg-white transition-opacity ${flash ? "opacity-90 duration-75" : "opacity-0 duration-500"}`} />
        </div>
      </div>

      {/* Commands */}
      <div className={kiosk ? "lg:flex lg:w-[380px] lg:shrink-0 lg:flex-col lg:overflow-y-auto" : "mt-6"}>
        <p className="mb-3 text-xs font-semibold uppercase tracking-[0.16em] text-navy-900/45">{d.hint}</p>
        <div className={`flex flex-wrap gap-2 ${kiosk ? "lg:flex-col lg:items-stretch" : ""}`}>
          {d.commands.map((c) => (
            <button
              key={c.intent}
              type="button"
              disabled={busy}
              onClick={() => run(c.intent, c.label)}
              className={`chip border-navy-900/15 bg-white text-navy-900 hover:border-plum-600 hover:text-plum-600 disabled:opacity-50 ${kiosk ? "!px-6 !py-3.5 !text-base" : ""}`}
            >
              {c.label}
              {c.intent === "book" && <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-800">{d.comingSoon}</span>}
              {c.intent === "music" && music && " ♪"}
            </button>
          ))}
          {music && (
            <button type="button" disabled={busy} onClick={() => run("stop", lang === "el" ? "Σταμάτα τη μουσική" : "Stop the music")} className={`chip border-plum-600 bg-plum-600 text-white ${kiosk ? "!px-6 !py-3.5 !text-base" : ""}`}>
              ■ {lang === "el" ? "Σταμάτα" : "Stop"}
            </button>
          )}
        </div>
        <form onSubmit={submit} className="mt-4 flex gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={d.inputPlaceholder}
            className={`field flex-1 ${kiosk ? "!py-4 !text-lg" : ""}`}
            aria-label={d.inputPlaceholder}
          />
          <button type="submit" disabled={busy || !input.trim()} className="btn-primary !px-6">
            {d.send}
          </button>
        </form>
      </div>
      </div>
    </div>
  );
}
