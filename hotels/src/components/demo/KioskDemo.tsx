"use client";
import { useState } from "react";
import Link from "next/link";
import { GlassesDemo } from "./GlassesDemo";
import { Logo } from "../Logo";
import { demoText } from "@/content/demo";

export function KioskDemo({ initialLang, hotel }: { initialLang: "en" | "el"; hotel?: string }) {
  const [lang, setLang] = useState(initialLang);
  const d = demoText[lang];

  function fullscreen() {
    const el = document.documentElement;
    if (document.fullscreenElement) document.exitFullscreen();
    else el.requestFullscreen?.().catch(() => {});
  }

  return (
    <div lang={lang} className="flex min-h-[100svh] flex-col bg-white lg:h-[100svh]">
      <header className="flex items-center justify-between gap-4 bg-brand px-5 py-4 text-white sm:px-8">
        <Logo light href={lang === "el" ? "/el" : "/"} />
        <h1 className="hidden font-display text-sm font-bold uppercase tracking-[0.2em] md:block">{d.kioskTitle}</h1>
        <div className="flex items-center gap-2">
          <button onClick={() => setLang(lang === "en" ? "el" : "en")} className="rounded-full border border-white/40 px-4 py-2 text-xs font-bold tracking-[0.15em] hover:bg-white/10">
            {lang === "en" ? "ΕΛ" : "EN"}
          </button>
          <button onClick={fullscreen} className="rounded-full border border-white/40 px-4 py-2 text-xs font-bold uppercase tracking-[0.15em] hover:bg-white/10">
            ⛶ <span className="hidden sm:inline">{d.fullscreen}</span>
          </button>
        </div>
      </header>
      <main className="flex min-h-0 flex-1 flex-col p-4 sm:p-6 lg:px-10">
        <GlassesDemo key={lang} lang={lang} kiosk hotel={hotel} />
      </main>
      <footer className="flex flex-col items-center justify-between gap-2 border-t border-navy-900/10 px-6 py-4 text-sm sm:flex-row">
        <span className="font-medium text-navy-900/70">{d.kioskCta}</span>
        <Link href={lang === "el" ? "/el#quote" : "/#quote"} className="font-display text-xs font-bold uppercase tracking-[0.2em] text-plum-600">
          {lang === "el" ? "Ζητήστε προσφορά →" : "Request a quote →"}
        </Link>
      </footer>
    </div>
  );
}
