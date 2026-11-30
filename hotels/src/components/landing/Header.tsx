"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Logo } from "../Logo";
import type { Dict } from "@/content/en";

export function Header({ t }: { t: Dict }) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 40);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  const solid = scrolled || open;
  const links = [
    ["#how", t.nav.how],
    ["#benefits", t.nav.benefits],
    ["#experiences", t.nav.useCases],
    ["#packages", t.nav.packages],
    ["#demo", t.nav.demo],
    ["#faq", t.nav.faq],
  ];
  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-all duration-500 ${
        solid ? "bg-white/90 shadow-[0_1px_0_rgba(11,16,51,0.06)] backdrop-blur-xl" : "bg-transparent"
      }`}
    >
      <div className="container-x flex h-20 items-center justify-between gap-6">
        <Logo href={t.lang === "el" ? "/el" : "/"} light={!solid} />
        <nav className="hidden items-center gap-7 lg:flex">
          {links.map(([href, label]) => (
            <a key={href} href={href} className={`text-[13px] font-medium transition hover:opacity-100 ${solid ? "text-navy-900/70 hover:text-plum-600" : "text-white/80 hover:text-white"}`}>
              {label}
            </a>
          ))}
        </nav>
        <div className="flex items-center gap-3">
          <Link
            href={t.nav.switchHref}
            title={t.nav.switchTitle}
            hrefLang={t.lang === "el" ? "en" : "el"}
            className={`rounded-full border px-3 py-1.5 text-[11px] font-bold tracking-[0.15em] transition ${solid ? "border-navy-900/15 text-navy-900 hover:border-plum-600" : "border-white/40 text-white hover:bg-white/10"}`}
          >
            {t.nav.switchLabel}
          </Link>
          <a href="#quote" className="btn-primary hidden !px-5 !py-2.5 sm:inline-flex">
            {t.nav.cta}
          </a>
          <button
            className={`lg:hidden ${solid ? "text-navy-900" : "text-white"}`}
            onClick={() => setOpen(!open)}
            aria-label="Menu"
            aria-expanded={open}
          >
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
              {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 8h16M4 16h16" />}
            </svg>
          </button>
        </div>
      </div>
      {open && (
        <nav className="container-x flex flex-col gap-1 pb-6 lg:hidden">
          {links.map(([href, label]) => (
            <a key={href} href={href} onClick={() => setOpen(false)} className="border-b border-navy-900/5 py-3 text-navy-900">
              {label}
            </a>
          ))}
          <a href="#quote" onClick={() => setOpen(false)} className="btn-primary mt-4">
            {t.nav.cta}
          </a>
        </nav>
      )}
    </header>
  );
}
