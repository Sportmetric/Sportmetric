import Image from "next/image";
import type { Dict } from "@/content/en";
import { Reveal } from "../Reveal";
import { DemoCallButton } from "./DemoCall";
import { PackageButton } from "./PackageButton";
import { ConciergeChat } from "./ConciergeChat";
import { Logo } from "../Logo";
import { CONTACT_EMAIL } from "@/lib/config";

function Heading({ eyebrow, title, text, center = false, light = false }: { eyebrow: string; title: string; text?: string; center?: boolean; light?: boolean }) {
  return (
    <Reveal className={`max-w-3xl ${center ? "mx-auto text-center" : ""}`}>
      <p className={`eyebrow ${light ? "!text-violet-200" : ""}`}>{eyebrow}</p>
      <h2 className={`h2 mt-5 ${light ? "text-white" : "text-navy-900"}`}>{title}</h2>
      {text && <p className={`lead mt-6 ${light ? "!text-white/70" : ""}`}>{text}</p>}
    </Reveal>
  );
}

export function Hero({ t }: { t: Dict }) {
  return (
    <section className="relative flex min-h-[100svh] items-end overflow-hidden bg-navy-950 text-white">
      <Image
        src="/images/hero-guest-wearing-glasses-resort.jpg"
        alt={t.hero.imageAlt}
        fill
        priority
        sizes="100vw"
        className="kenburns object-cover"
      />
      <div className="absolute inset-0 bg-gradient-to-tr from-navy-950/95 via-plum-800/60 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-navy-950/70 to-transparent" />
      <div className="container-x relative pb-20 pt-40 sm:pb-28">
        <p className="eyebrow !text-violet-200">{t.hero.eyebrow}</p>
        <h1 className="h-display mt-6 max-w-4xl text-[1.9rem] leading-[1.2] sm:text-5xl lg:text-[3.6rem]">{t.hero.title}</h1>
        <p className="mt-8 max-w-2xl text-base leading-relaxed text-white/80 sm:text-lg">{t.hero.subtitle}</p>
        <div className="mt-10 flex flex-col gap-3 sm:flex-row">
          <a href="#quote" className="btn-light">
            {t.hero.primary}
          </a>
          <DemoCallButton t={t} className="btn-ghost" label={t.hero.secondary} />
        </div>
        <ul className="mt-14 flex flex-wrap gap-x-8 gap-y-3 text-[12px] font-medium uppercase tracking-[0.16em] text-white/70">
          {t.hero.badges.map((b) => (
            <li key={b} className="flex items-center gap-2">
              <span className="h-1.5 w-1.5 rounded-full bg-violet-300" />
              {b}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function HowItWorks({ t }: { t: Dict }) {
  return (
    <section id="how" className="section scroll-mt-16">
      <div className="container-x">
        <Heading eyebrow={t.how.eyebrow} title={t.how.title} />
        <div className="mt-16 grid gap-12 md:grid-cols-3 md:gap-8 lg:gap-12">
          {t.how.steps.map((s, i) => (
            <Reveal key={s.title} delay={i * 120}>
              <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-sand-100">
                <Image src={s.image} alt={s.alt} fill sizes="(min-width:768px) 33vw, 100vw" className="object-cover transition duration-700 hover:scale-105" />
              </div>
              <div className="mt-7 flex items-baseline gap-4">
                <span className="font-display text-3xl font-bold text-gradient">0{i + 1}</span>
                <h3 className="font-display text-sm font-bold uppercase tracking-[0.12em]">{s.title}</h3>
              </div>
              <p className="mt-3 leading-relaxed text-navy-900/65">{s.text}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Benefits({ t }: { t: Dict }) {
  return (
    <section id="benefits" className="section scroll-mt-16 bg-sand-50">
      <div className="container-x grid items-center gap-16 lg:grid-cols-2 lg:gap-24">
        <div>
          <Heading eyebrow={t.benefits.eyebrow} title={t.benefits.title} />
          <div className="mt-14 grid gap-10 sm:grid-cols-2">
            {t.benefits.items.map((b, i) => (
              <Reveal key={b.title} delay={i * 100}>
                <div className="mb-5 h-px w-12 bg-brand" />
                <h3 className="text-lg font-semibold">{b.title}</h3>
                <p className="mt-2 leading-relaxed text-navy-900/65">{b.text}</p>
              </Reveal>
            ))}
          </div>
        </div>
        <Reveal className="relative aspect-[4/5] overflow-hidden rounded-[2rem] lg:aspect-[4/5]">
          <Image src={t.benefits.image} alt={t.benefits.imageAlt} fill sizes="(min-width:1024px) 50vw, 100vw" className="object-cover" />
        </Reveal>
      </div>
    </section>
  );
}

export function UseCases({ t }: { t: Dict }) {
  return (
    <section id="experiences" className="section scroll-mt-16">
      <div className="container-x">
        <Heading eyebrow={t.useCases.eyebrow} title={t.useCases.title} />
      </div>
      <div className="mt-16 flex snap-x snap-mandatory gap-5 overflow-x-auto px-5 pb-6 sm:px-8 lg:mx-auto lg:grid lg:max-w-7xl lg:grid-cols-5 lg:overflow-visible lg:px-12">
        {t.useCases.items.map((u, i) => (
          <Reveal key={u.title} delay={i * 90} className="w-[78vw] shrink-0 snap-start sm:w-[44vw] lg:w-auto">
            <article className="group">
              <div className="relative aspect-[3/4] overflow-hidden rounded-2xl bg-sand-100">
                <Image src={u.image} alt={u.alt} fill sizes="(min-width:1024px) 20vw, 80vw" className="object-cover transition duration-700 group-hover:scale-105" />
                <div className="absolute inset-0 bg-gradient-to-t from-navy-950/80 via-transparent to-transparent" />
                <h3 className="absolute bottom-5 left-5 right-5 font-display text-[13px] font-bold uppercase leading-snug tracking-[0.12em] text-white">{u.title}</h3>
              </div>
              <p className="mt-5 text-[15px] leading-relaxed text-navy-900/65">{u.text}</p>
              {u.note && (
                <p className="mt-3 flex gap-2 rounded-xl bg-amber-50 p-3 text-[13px] leading-snug text-amber-900">
                  <span aria-hidden>⚠︎</span>
                  {u.note}
                </p>
              )}
            </article>
          </Reveal>
        ))}
      </div>
    </section>
  );
}

export function Packages({ t }: { t: Dict }) {
  return (
    <section id="packages" className="section scroll-mt-16 bg-sand-50">
      <div className="container-x">
        <Heading eyebrow={t.packages.eyebrow} title={t.packages.title} text={t.packages.intro} center />
        <div className="mx-auto mt-16 grid max-w-6xl gap-6 lg:grid-cols-3">
          {t.packages.tiers.map((p, i) => {
            const featured = p.id === "resort";
            return (
              <Reveal key={p.id} delay={i * 120}>
                <div
                  className={`relative flex h-full flex-col rounded-3xl p-8 sm:p-10 ${
                    featured ? "bg-brand text-white shadow-[0_30px_80px_-30px_rgba(42,18,96,0.8)]" : "border border-navy-900/10 bg-white"
                  }`}
                >
                  {featured && (
                    <span className="absolute -top-3 left-8 rounded-full bg-white px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-plum-600 shadow">
                      {t.packages.popular}
                    </span>
                  )}
                  <h3 className="font-display text-lg font-bold uppercase tracking-[0.16em]">{p.name}</h3>
                  <p className={`mt-2 text-sm ${featured ? "text-white/70" : "text-navy-900/60"}`}>{p.tagline}</p>
                  <p className="mt-8 flex items-baseline gap-2">
                    <span className="font-display text-5xl font-bold">{p.units}</span>
                    <span className={`text-sm uppercase tracking-[0.14em] ${featured ? "text-white/70" : "text-navy-900/50"}`}>{t.packages.unitsLabel}</span>
                  </p>
                  <ul className="mt-8 flex-1 space-y-3.5 text-[15px]">
                    {p.features.map((f) => (
                      <li key={f} className="flex gap-3">
                        <svg className={`mt-1 h-4 w-4 shrink-0 ${featured ? "text-violet-200" : "text-plum-600"}`} viewBox="0 0 20 20" fill="currentColor">
                          <path d="M7.7 13.3 4.4 10l-1.1 1.1 4.4 4.4 9.4-9.4-1.1-1.1z" />
                        </svg>
                        <span className={featured ? "text-white/90" : "text-navy-900/80"}>{f}</span>
                      </li>
                    ))}
                  </ul>
                  <PackageButton quantity={p.units} className={`mt-10 w-full ${featured ? "btn-light" : "btn-outline"}`}>
                    {t.packages.cta}
                  </PackageButton>
                </div>
              </Reveal>
            );
          })}
        </div>
        <p className="mt-10 text-center text-sm text-navy-900/55">{t.packages.note}</p>
      </div>
    </section>
  );
}

export function Concierge({ t }: { t: Dict }) {
  return (
    <section className="relative overflow-hidden bg-navy-950 py-24 text-white sm:py-32 lg:py-40">
      <Image src={t.concierge.image} alt={t.concierge.imageAlt} fill sizes="100vw" className="object-cover opacity-30" />
      <div className="absolute inset-0 bg-gradient-to-br from-navy-950 via-navy-950/90 to-plum-800/80" />
      <div className="container-x relative grid items-center gap-16 lg:grid-cols-2">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-violet-300/40 bg-violet-300/10 px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.2em] text-violet-200">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-violet-300" />
            {t.concierge.badge}
          </span>
          <h2 className="h2 mt-6">{t.concierge.title}</h2>
          <p className="lead mt-6 !text-white/70">{t.concierge.text}</p>
          <ul className="mt-8 flex flex-wrap gap-2">
            {t.concierge.examples.map((e) => (
              <li key={e} className="rounded-full border border-white/15 px-4 py-2 text-sm text-white/80">
                “{e}”
              </li>
            ))}
          </ul>
          <p className="mt-10 border-l-2 border-violet-300/50 pl-4 text-sm leading-relaxed text-white/55">{t.concierge.disclaimer}</p>
        </div>
        <ConciergeChat dialog={t.concierge.dialog} badge={t.concierge.badge} />
      </div>
    </section>
  );
}

export function Faq({ t }: { t: Dict }) {
  return (
    <section id="faq" className="section scroll-mt-16">
      <div className="container-x grid gap-12 lg:grid-cols-[1fr_1.6fr] lg:gap-24">
        <Heading eyebrow={t.faq.eyebrow} title={t.faq.title} />
        <div className="divide-y divide-navy-900/10 border-y border-navy-900/10">
          {t.faq.items.map((f) => (
            <details key={f.q} className="group py-6">
              <summary className="flex cursor-pointer items-center justify-between gap-6 text-lg font-medium">
                {f.q}
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-navy-900/15 text-plum-600 transition group-open:rotate-45">+</span>
              </summary>
              <p className="mt-4 max-w-2xl leading-relaxed text-navy-900/65">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Footer({ t }: { t: Dict }) {
  return (
    <footer className="bg-navy-950 text-white/70">
      <div className="container-x flex flex-col gap-10 py-16 md:flex-row md:items-start md:justify-between">
        <div className="max-w-sm">
          <Logo light href={t.lang === "el" ? "/el" : "/"} />
          <p className="mt-5 text-sm leading-relaxed">{t.footer.tagline}</p>
        </div>
        <div className="flex flex-col gap-2 text-sm">
          <p className="eyebrow !text-violet-200">{t.footer.contact}</p>
          <a href={`mailto:${CONTACT_EMAIL}`} className="mt-2 hover:text-white">
            {CONTACT_EMAIL}
          </a>
          <a href={t.lang === "el" ? "/demo?lang=el" : "/demo"} className="hover:text-white">
            {t.footer.demo}
          </a>
          <a href={t.nav.switchHref} className="hover:text-white">
            {t.nav.switchTitle}
          </a>
        </div>
      </div>
      <div className="border-t border-white/10">
        <p className="container-x py-6 text-xs text-white/40">
          © {new Date().getFullYear()} Innometrics. {t.footer.rights}
        </p>
      </div>
    </footer>
  );
}
