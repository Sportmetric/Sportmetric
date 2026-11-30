"use client";
import { useEffect, useRef, useState } from "react";
import type { Dict } from "@/content/en";
import { DemoCallButton } from "./DemoCall";

export function QuoteForm({ t }: { t: Dict }) {
  const f = t.form;
  const wrapRef = useRef<HTMLDivElement>(null);
  const [quantity, setQuantity] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");

  // Clicking "Request a quote" on a package fills in the quantity.
  useEffect(() => {
    const on = (e: Event) => setQuantity(String((e as CustomEvent).detail.quantity));
    window.addEventListener("im:prefill", on);
    return () => window.removeEventListener("im:prefill", on);
  }, []);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    setState("sending");
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...data, kind: "quote", lang: t.lang }),
      });
      setState(res.ok ? "done" : "error");
      if (res.ok) wrapRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    } catch {
      setState("error");
    }
  }

  return (
    <section id="quote" className="section scroll-mt-10 bg-sand-50">
      <div className="container-x grid gap-14 lg:grid-cols-[1fr_1.5fr] lg:gap-24">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <p className="eyebrow">{f.eyebrow}</p>
          <h2 className="h2 mt-5">{f.title}</h2>
          <p className="lead mt-6">{f.text}</p>
          <div className="mt-10 rounded-2xl border border-navy-900/10 bg-white p-6">
            <p className="font-medium">{f.demoCta}</p>
            <DemoCallButton t={t} className="btn-outline mt-4" label={f.demoButton} />
          </div>
        </div>

        <div ref={wrapRef} className="rounded-[2rem] bg-white p-6 shadow-[0_30px_80px_-40px_rgba(11,16,51,0.35)] sm:p-10">
          {state === "done" ? (
            <div className="py-16 text-center">
              <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-brand text-2xl text-white">✓</div>
              <h3 className="mt-8 font-display text-xl font-bold uppercase tracking-[0.1em]">{f.successTitle}</h3>
              <p className="mx-auto mt-4 max-w-md text-navy-900/65">{f.successText}</p>
              <button className="btn-outline mt-10" onClick={() => setState("idle")}>
                {f.another}
              </button>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-10">
              {/* Honeypot against spam bots – hidden from people */}
              <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />

              <fieldset>
                <legend className="eyebrow mb-5">{f.sections.hotel}</legend>
                <div className="grid gap-5 sm:grid-cols-2">
                  <label className="sm:col-span-2">
                    <span className="field-label">{f.fields.hotelName} *</span>
                    <input name="hotel_name" required autoComplete="organization" className="field" />
                  </label>
                  <label>
                    <span className="field-label">{f.fields.country} *</span>
                    <select name="country" required className="field" defaultValue="">
                      <option value="" disabled>
                        {f.select}
                      </option>
                      {f.countries.map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span className="field-label">{f.fields.city}</span>
                    <input name="city" className="field" />
                  </label>
                  <label>
                    <span className="field-label">{f.fields.rooms}</span>
                    <input name="rooms" type="number" min={1} inputMode="numeric" className="field" />
                  </label>
                </div>
              </fieldset>

              <fieldset>
                <legend className="eyebrow mb-5">{f.sections.contact}</legend>
                <div className="grid gap-5 sm:grid-cols-2">
                  <label>
                    <span className="field-label">{f.fields.contactName} *</span>
                    <input name="contact_name" required autoComplete="name" className="field" />
                  </label>
                  <label>
                    <span className="field-label">{f.fields.contactRole}</span>
                    <input name="contact_role" placeholder={f.fields.contactRolePlaceholder} autoComplete="organization-title" className="field" />
                  </label>
                  <label>
                    <span className="field-label">{f.fields.email} *</span>
                    <input name="email" type="email" required autoComplete="email" className="field" />
                  </label>
                  <label>
                    <span className="field-label">{f.fields.phone}</span>
                    <input name="phone" type="tel" autoComplete="tel" placeholder="+30 / +971 / +960 …" className="field" />
                  </label>
                </div>
              </fieldset>

              <fieldset>
                <legend className="eyebrow mb-5">{f.sections.needs}</legend>
                <div className="grid gap-5 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label>
                      <span className="field-label">{f.fields.quantity}</span>
                      <input name="quantity" type="number" min={1} inputMode="numeric" value={quantity} onChange={(e) => setQuantity(e.target.value)} className="field" />
                    </label>
                    <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
                      <span className="text-navy-900/50">{f.quantityPresets}</span>
                      {t.packages.tiers.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => setQuantity(String(p.units))}
                          className={`chip ${quantity === String(p.units) ? "border-plum-600 bg-plum-600 text-white" : "border-navy-900/15 hover:border-plum-600"}`}
                        >
                          {p.name} · {p.units}
                        </button>
                      ))}
                    </div>
                  </div>
                  <fieldset>
                    <legend className="field-label">{f.fields.duration}</legend>
                    <div className="flex flex-col gap-2">
                      {f.durations.map((d) => (
                        <Radio key={d.value} name="duration" value={d.value} label={d.label} />
                      ))}
                    </div>
                  </fieldset>
                  <fieldset>
                    <legend className="field-label">{f.fields.branding}</legend>
                    <div className="flex flex-col gap-2">
                      {f.brandingOptions.map((d) => (
                        <Radio key={d.value} name="branding" value={d.value} label={d.label} />
                      ))}
                    </div>
                  </fieldset>
                  <label className="sm:col-span-2">
                    <span className="field-label">{f.fields.comments}</span>
                    <textarea name="comments" rows={4} placeholder={f.fields.commentsPlaceholder} className="field resize-y" />
                  </label>
                </div>
              </fieldset>

              {state === "error" && <p className="rounded-xl bg-red-50 p-4 text-sm text-red-700">{f.error}</p>}

              <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-navy-900/50">{f.consent}</p>
                <button type="submit" disabled={state === "sending"} className="btn-primary w-full sm:w-auto">
                  {state === "sending" ? f.sending : f.submit}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}

function Radio({ name, value, label }: { name: string; value: string; label: string }) {
  return (
    <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-navy-900/10 px-4 py-3 text-[15px] transition has-[:checked]:border-plum-600 has-[:checked]:bg-plum-600/5">
      <input type="radio" name={name} value={value} className="accent-plum-600" />
      {label}
    </label>
  );
}
