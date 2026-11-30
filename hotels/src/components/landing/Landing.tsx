import type { Dict } from "@/content/en";
import { Header } from "./Header";
import { Benefits, Concierge, Faq, Footer, Hero, HowItWorks, Packages, UseCases } from "./Sections";
import { QuoteForm } from "./QuoteForm";
import { GlassesDemo } from "../demo/GlassesDemo";
import { Reveal } from "../Reveal";

export function Landing({ t }: { t: Dict }) {
  return (
    <>
      <Header t={t} />
      <main>
        <Hero t={t} />
        <HowItWorks t={t} />
        <Benefits t={t} />
        <UseCases t={t} />
        <section id="demo" className="section scroll-mt-16 bg-gradient-to-b from-white via-sand-50 to-white">
          <div className="container-x">
            <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
              <Reveal className="max-w-2xl">
                <p className="eyebrow">{t.demoSection.eyebrow}</p>
                <h2 className="h2 mt-5">{t.demoSection.title}</h2>
                <p className="lead mt-6">{t.demoSection.text}</p>
              </Reveal>
              <a href={t.lang === "el" ? "/demo?lang=el" : "/demo"} className="btn-outline shrink-0">
                {t.demoSection.fullscreen} ↗
              </a>
            </div>
            <div className="mx-auto mt-14 max-w-5xl">
              <GlassesDemo lang={t.lang as "en" | "el"} />
            </div>
          </div>
        </section>
        <Packages t={t} />
        <Concierge t={t} />
        <Faq t={t} />
        <QuoteForm t={t} />
      </main>
      <Footer t={t} />
    </>
  );
}
