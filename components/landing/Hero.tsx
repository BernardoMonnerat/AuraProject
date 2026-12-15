import { Check } from "lucide-react";
import { PAGINAS_COPY } from "@/lib/paginas-copy";
import Button from "@/components/ui/Button";
import { ChatTopo } from "@/components/site/ChatAura";
import type { Copy, Lang } from "@/lib/landing-copy";

/** Primeira dobra: promessa à esquerda e o chat da Aura funcionando à direita (o visitante testa na hora). */
export default function Hero({ t, lang, planos }: { t: Copy["hero"]; lang: Lang; planos: string }) {
  return (
    <section className="mesh relative overflow-hidden" aria-labelledby="titulo-principal">
      <div className="grid-bg pointer-events-none absolute inset-0" aria-hidden="true" />
      {/* Símbolo da marca (designer do Guilherme), grande e desfocado atrás do chat. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/marca/aura-a-512.webp"
        alt=""
        aria-hidden="true"
        width={512}
        height={512}
        className="aura-flutua pointer-events-none absolute -right-24 top-6 hidden w-[620px] opacity-[0.22] blur-[2px] lg:block"
      />
      <div className="relative mx-auto grid max-w-content items-center gap-12 px-5 pb-16 pt-14 sm:pt-20 lg:grid-cols-[1.05fr_0.95fr] lg:gap-8 lg:pb-24 lg:pt-24">
        <div className="max-w-xl">
          <span className="fade-up inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 py-1 pl-1.5 pr-3 text-xs font-medium text-text">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/marca/aura-a-64.png" alt="" width={16} height={16} className="h-4 w-4" />
            {t.badge}
          </span>
          <h1 id="titulo-principal" className="fade-up fade-up-1 mt-6 text-[2.75rem] font-semibold leading-[0.98] tracking-tightest sm:text-6xl lg:text-[4.4rem]">
            {t.headline[0]}
            <br />
            <span className="text-gradient">{t.headline[1]}</span>
          </h1>
          <p className="fade-up fade-up-2 mt-6 max-w-lg text-[17px] leading-relaxed text-muted sm:text-lg">{t.sub}</p>
          <div className="fade-up fade-up-3 mt-8 flex flex-col gap-3 sm:flex-row">
            <Button size="lg" href="/app">
              {t.cta}
            </Button>
            <Button size="lg" variant="secondary" href={planos}>
              {t.secondary}
            </Button>
          </div>
          <ul className="fade-up fade-up-3 mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted">
            {t.trust.map((item) => (
              <li key={item} className="inline-flex items-center gap-1.5">
                <Check size={14} className="text-sky" aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <div className="fade-in relative">
          <ChatTopo lang={lang} t={PAGINAS_COPY[lang].chat} />
        </div>
      </div>
    </section>
  );
}
