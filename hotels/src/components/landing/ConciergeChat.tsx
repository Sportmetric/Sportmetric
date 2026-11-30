"use client";
import { useEffect, useRef, useState } from "react";

type Line = { from: string; text: string };

/** The animated "Book me a table" conversation (future feature preview). */
export function ConciergeChat({ dialog, badge }: { dialog: Line[]; badge: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(0);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setStarted(true), { threshold: 0.4 });
    if (ref.current) io.observe(ref.current);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!started) return;
    if (shown >= dialog.length) {
      const reset = setTimeout(() => setShown(0), 6000);
      return () => clearTimeout(reset);
    }
    const next = setTimeout(() => setShown((s) => s + 1), shown === 0 ? 400 : 1700);
    return () => clearTimeout(next);
  }, [started, shown, dialog.length]);

  return (
    <div ref={ref} className="relative mx-auto w-full max-w-md">
      <div className="absolute -inset-6 rounded-[2.5rem] bg-plum-600/30 blur-3xl" />
      <div className="relative rounded-[2rem] border border-white/10 bg-white/[0.06] p-6 backdrop-blur-xl sm:p-8">
        <div className="mb-6 flex items-center justify-between text-[11px] uppercase tracking-[0.2em] text-white/50">
          <span>AI Concierge</span>
          <span className="rounded-full bg-white/10 px-2 py-0.5">{badge}</span>
        </div>
        <div className="flex min-h-[300px] flex-col gap-3">
          {dialog.slice(0, shown).map((l, i) => (
            <div
              key={i}
              className={`max-w-[85%] animate-[fadeUp_.5s_ease-out_both] rounded-2xl px-4 py-3 text-[15px] leading-snug ${
                l.from === "guest" ? "self-end rounded-br-md bg-white text-navy-900" : "self-start rounded-bl-md bg-gradient-to-br from-plum-600 to-navy-800 text-white"
              }`}
            >
              {l.from !== "guest" && <span className="mb-1 block text-[10px] uppercase tracking-[0.18em] text-white/50">Glasses</span>}
              {l.text}
            </div>
          ))}
          {shown < dialog.length && started && (
            <div className={`flex gap-1 px-2 py-3 ${dialog[shown]?.from === "guest" ? "self-end" : "self-start"}`}>
              {[0, 1, 2].map((d) => (
                <span key={d} className="h-1.5 w-1.5 animate-bounce rounded-full bg-white/50" style={{ animationDelay: `${d * 120}ms` }} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
