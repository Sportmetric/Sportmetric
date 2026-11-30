"use client";
import { useEffect, useState } from "react";
import type { Dict } from "@/content/en";
import { CALENDLY_URL } from "@/lib/config";

const TIMES = Array.from({ length: 19 }, (_, i) => {
  const m = 9 * 60 + i * 30;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${m % 60 ? "30" : "00"}`;
});

function tomorrow() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
}

/**
 * "Book a demo call" button.
 * If NEXT_PUBLIC_CALENDLY_URL is set, it opens your Calendly page inside the popup.
 * Otherwise it opens a simple date/time request form that is saved like a quote request.
 */
export function DemoCallButton({ t, className, label }: { t: Dict; className: string; label: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} onClick={() => setOpen(true)}>
        {label}
      </button>
      {open && <DemoCallModal t={t} onClose={() => setOpen(false)} />}
    </>
  );
}

function DemoCallModal({ t, onClose }: { t: Dict; onClose: () => void }) {
  const c = t.demoCall;
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", esc);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", esc);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget));
    setState("sending");
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...f, kind: "demo", lang: t.lang, demo_at: `${f.date} ${f.time}` }),
      });
      setState(res.ok ? "done" : "error");
    } catch {
      setState("error");
    }
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-navy-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-6" onClick={onClose} role="dialog" aria-modal="true" aria-label={c.title}>
      <div
        className={`relative max-h-[92svh] w-full overflow-y-auto rounded-t-3xl bg-white text-navy-900 shadow-2xl sm:rounded-3xl ${CALENDLY_URL ? "max-w-4xl" : "max-w-lg"}`}
        onClick={(e) => e.stopPropagation()}
      >
        <button onClick={onClose} aria-label={c.close} className="absolute right-4 top-4 z-10 grid h-9 w-9 place-items-center rounded-full bg-sand-100 text-lg hover:bg-sand-100/70">
          ×
        </button>
        {CALENDLY_URL ? (
          <iframe
            src={`${CALENDLY_URL}${CALENDLY_URL.includes("?") ? "&" : "?"}hide_gdpr_banner=1&primary_color=5b2a9e`}
            title={c.title}
            className="h-[80svh] w-full"
          />
        ) : state === "done" ? (
          <div className="p-10 text-center">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-brand text-2xl text-white">✓</div>
            <h3 className="mt-6 font-display text-lg font-bold uppercase tracking-[0.1em]">{c.successTitle}</h3>
            <p className="mt-3 text-navy-900/65">{c.successText}</p>
            <button onClick={onClose} className="btn-primary mt-8">
              {c.close}
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="p-7 sm:p-10">
            <h3 className="font-display text-lg font-bold uppercase tracking-[0.1em]">{c.title}</h3>
            <p className="mt-2 text-sm text-navy-900/65">{c.text}</p>
            <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
            <div className="mt-7 grid grid-cols-2 gap-4">
              <label className="col-span-2 sm:col-span-1">
                <span className="field-label">{c.date}</span>
                <input type="date" name="date" required min={tomorrow()} defaultValue={tomorrow()} className="field" />
              </label>
              <label className="col-span-2 sm:col-span-1">
                <span className="field-label">{c.time}</span>
                <select name="time" required className="field" defaultValue="11:00">
                  {TIMES.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              <label className="col-span-2">
                <span className="field-label">{c.timezone}</span>
                <select name="demo_timezone" className="field">
                  {c.timezones.map((z) => (
                    <option key={z.value} value={z.value}>
                      {z.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="col-span-2">
                <span className="field-label">{c.name} *</span>
                <input name="contact_name" required autoComplete="name" className="field" />
              </label>
              <label className="col-span-2">
                <span className="field-label">{c.hotel} *</span>
                <input name="hotel_name" required autoComplete="organization" className="field" />
              </label>
              <label className="col-span-2 sm:col-span-1">
                <span className="field-label">{c.email} *</span>
                <input name="email" type="email" required autoComplete="email" className="field" />
              </label>
              <label className="col-span-2 sm:col-span-1">
                <span className="field-label">{c.phone}</span>
                <input name="phone" type="tel" autoComplete="tel" className="field" />
              </label>
            </div>
            {state === "error" && <p className="mt-4 text-sm text-red-600">{c.error}</p>}
            <button type="submit" disabled={state === "sending"} className="btn-primary mt-8 w-full">
              {state === "sending" ? c.sending : c.submit}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
