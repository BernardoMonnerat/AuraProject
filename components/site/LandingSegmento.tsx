import { natalTexto } from "@/lib/natal-texto";
import { tr } from "@/lib/i18n/frases";
import { destacar } from "@/components/ui/Destaque";
import Link from "next/link";
import { ArrowRight, Check, Clapperboard, Code2, Info, MessageCircle, MessagesSquare, X } from "lucide-react";
import Button from "@/components/ui/Button";
import { HelixChronoMatrix } from "@/components/ui/helix-chrono-matrix";
import { COPY, type Lang } from "@/lib/landing-copy";
import { PAGINAS_COPY } from "@/lib/paginas-copy";
import { SEGMENTO_COPY } from "@/lib/segmentos";
import { caminho, type SegmentoId } from "@/lib/rotas";
import Planos from "@/components/landing/Planos";
import Tabela from "@/components/landing/Tabela";
import { VITRINE } from "@/lib/vitrine-copy";
import Faq from "@/components/landing/Faq";
import { Final } from "@/components/landing/Footer";
import Casca from "./Casca";
import JsonLdPagina from "./JsonLdPagina";
import ParaQuem from "./ParaQuem";
import { ICONE_SEGMENTO } from "./icones";
import Advogados from "./segmentos/Advogados";
import Marketing from "./segmentos/Marketing";
import Programadores from "./segmentos/Programadores";
import Estudantes from "./segmentos/Estudantes";
import Empresas from "./segmentos/Empresas";
import type { ComponentType } from "react";
import type { PropsSegmento } from "./segmentos/comum";

/** Páginas com desenho próprio: trocam a promessa, a dor, os exemplos e as provas; o resto da página é igual. */
const ESPECIAIS: Partial<Record<SegmentoId, ComponentType<PropsSegmento>>> = { advogados: Advogados, marketing: Marketing, programadores: Programadores, estudantes: Estudantes, empresas: Empresas };

/**
 * Landing page de um perfil de cliente. Estrutura de venda: promessa → dor → como resolve (exemplos reais)
 * → provas → plano com compra no próprio site → objeções (FAQ) → chamada final.
 * Visual: hélice 3D do 21st.dev (helix-chrono-matrix, já usada na Koda Admin) atrás da conversa de exemplo.
 */
export default function LandingSegmento({ lang, segmento }: { lang: Lang; segmento: SegmentoId }) {
  const s = SEGMENTO_COPY[lang][segmento];
  const tp = PAGINAS_COPY[lang];
  const t = COPY[lang];
  const aqui = caminho({ segmento }, lang);
  const home = caminho({ pagina: "home" }, lang);
  const Icone = ICONE_SEGMENTO[segmento];
  const exemplo = s.casos.itens[0];
  const Especial = ESPECIAIS[segmento];

  return (
    <Casca lang={lang} onde={{ segmento }}>
      <JsonLdPagina
        lang={lang}
        caminho={aqui}
        nome={s.meta.title}
        descricao={s.meta.description}
        migalhas={[
          { nome: tp.migalha.inicio, caminho: home },
          { nome: tp.nav.paraQuem, caminho: `${home === "/" ? "" : home}/#para-quem` },
          { nome: s.menu, caminho: aqui },
        ]}
        faq={s.faq}
      />

      {Especial ? (
        /* Páginas noturnas nos dois temas: as cores de texto do escuro valem aqui dentro. */
        <div className="dark text-text"><Especial lang={lang} segmento={segmento} /></div>
      ) : (
        <>
      {/* Promessa */}
      <section className="mesh relative overflow-hidden" aria-labelledby="titulo-segmento">
        <div className="grid-bg pointer-events-none absolute inset-0" aria-hidden="true" />
        <div className="relative mx-auto grid max-w-content items-center gap-12 px-5 pb-16 pt-10 sm:pt-16 lg:grid-cols-[1.05fr_0.95fr] lg:gap-10 lg:pb-24">
          <div className="max-w-xl">
            <nav aria-label={lang === "pt" ? "Trilha" : tr(lang, "Breadcrumb")} className="fade-up text-sm text-muted">
              <Link href={home} className="hover:text-text">{tp.migalha.inicio}</Link>
              <span aria-hidden="true"> / </span>
              <span aria-current="page">{s.menu}</span>
            </nav>
            <span className="fade-up mt-5 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 py-1 pl-1.5 pr-3 text-xs font-medium">
              <span className="grid h-5 w-5 place-items-center rounded-full bg-primary/20 text-sky">
                <Icone size={12} aria-hidden="true" />
              </span>
              {s.hero.badge}
            </span>
            <h1 id="titulo-segmento" className="fade-up fade-up-1 mt-5 text-[2.6rem] font-semibold leading-[1.02] tracking-tightest sm:text-6xl">
              {s.hero.titulo[0]}
              <br />
              <span className="text-gradient">{s.hero.titulo[1]}</span>
            </h1>
            <p className="fade-up fade-up-2 mt-6 text-[17px] leading-relaxed text-muted sm:text-lg">{s.hero.sub}</p>
            <div className="fade-up fade-up-3 mt-8 flex flex-col gap-3 sm:flex-row">
              <Button size="lg" href="/app">{tp.segmento.cta}</Button>
              <Button size="lg" variant="secondary" href="#planos">{tp.segmento.assinar[s.hero.plano]}</Button>
            </div>
            <ul className="fade-up fade-up-3 mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted">
              {t.hero.trust.map((item) => (
                <li key={item} className="inline-flex items-center gap-1.5">
                  <Check size={14} className="text-sky" aria-hidden="true" />
                  {item}
                </li>
              ))}
            </ul>
            {/* Âncora de preço real: o que custariam as assinaturas separadas */}
            <p className="fade-up fade-up-3 mt-5 text-sm text-muted">
              <s className="decoration-[#f87171] decoration-2">{VITRINE[lang].barra.ancora}</s>{" "}
              <span className="font-semibold text-text">{tp.segmento.precoNota}</span>
            </p>
          </div>

          <figure className="fade-in m-0">
            <HelixChronoMatrix transparente controles className="h-[440px] rounded-4xl border border-line bg-surface/60 shadow-elev sm:h-[480px]">
              <div className="absolute inset-x-5 bottom-20 grid gap-3 sm:inset-x-8">
                <p className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-primary px-4 py-3 text-sm text-white shadow-glow">{exemplo.pedido}</p>
                <div className="max-w-[90%] rounded-2xl rounded-bl-md border border-line bg-bg/85 px-4 py-3 text-sm shadow-elev backdrop-blur-md">
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
                    <span className="rounded-full bg-primary/15 px-2 py-0.5 font-semibold text-sky">Raio-X</span>
                    {tp.segmento.escolheu}: <strong className="text-text">{exemplo.ia}</strong> · {exemplo.motivo}
                  </p>
                  <p className="mt-2 text-text">{exemplo.resultado}</p>
                </div>
              </div>
            </HelixChronoMatrix>
            <figcaption className="mt-2 text-center text-sm text-muted">{tp.segmento.heliceLegenda}</figcaption>
          </figure>
        </div>
      </section>

      {/* Dor */}
      <section className="max-md:hidden border-t border-line" aria-labelledby="dores-titulo">
        <div className="mx-auto max-w-content px-5 py-20 sm:py-24">
          <h2 id="dores-titulo" className="max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">{destacar(s.dores.titulo)}</h2>
          <ul className="mt-10 grid gap-4 md:grid-cols-3">
            {s.dores.itens.map((d) => (
              <li key={d.titulo} className="card p-6">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-ink/5 text-muted"><X size={16} aria-hidden="true" /></span>
                <h3 className="mt-4 text-lg font-semibold">{d.titulo}</h3>
                <p className="mt-2 text-muted">{d.texto}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Como resolve */}
      <section className="border-t border-line bg-surface/40" aria-labelledby="casos-titulo">
        <div className="mx-auto max-w-content px-5 py-20 sm:py-24">
          <div className="max-w-2xl">
            <h2 id="casos-titulo" className="text-3xl font-semibold tracking-tight sm:text-4xl">{destacar(s.casos.titulo)}</h2>
            <p className="mt-4 text-lg text-muted">{s.casos.sub}</p>
          </div>
          <ol className="mt-10 grid gap-4 lg:grid-cols-3">
            {s.casos.itens.map((c, i) => (
              <li key={c.pedido} className="card flex flex-col p-6">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted">{String(i + 1).padStart(2, "0")}</span>
                <p className="mt-3 flex-1 rounded-2xl rounded-br-md bg-primary/10 px-4 py-3 text-[15px] leading-relaxed">“{c.pedido}”</p>
                <dl className="mt-5 grid gap-3 text-sm">
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-muted">{tp.segmento.escolheu}</dt>
                    <dd className="rounded-full border border-primary/30 bg-primary/10 px-2.5 py-0.5 font-semibold text-sky">{c.ia}</dd>
                  </div>
                  <div className="flex items-start justify-between gap-3">
                    <dt className="text-muted">{tp.segmento.porque}</dt>
                    <dd className="text-right">{c.motivo}</dd>
                  </div>
                  <div className="border-t border-line pt-3">
                    <dt className="flex items-center gap-1.5 text-muted"><ArrowRight size={14} aria-hidden="true" />{tp.segmento.resultado}</dt>
                    <dd className="mt-1 font-medium">{c.resultado}</dd>
                  </div>
                </dl>
              </li>
            ))}
          </ol>
          {s.cuidado && (
            <p className="mt-8 flex max-w-3xl items-start gap-3 rounded-2xl border border-dashed border-sky/50 bg-sky/5 p-4 text-sm leading-relaxed text-muted">
              <Info size={18} className="mt-0.5 shrink-0 text-sky" aria-hidden="true" />
              {s.cuidado}
            </p>
          )}
        </div>
      </section>

        </>
      )}

      {/* Tudo no mesmo plano */}
      <section className="border-t border-line" aria-labelledby="incluso-titulo">
        <div className="mx-auto max-w-content px-5 py-20 sm:py-24">
          <div className="max-w-2xl">
            <h2 id="incluso-titulo" className="text-3xl font-semibold tracking-tight sm:text-4xl">{destacar(tp.segmento.inclusoTitulo)}</h2>
            <p className="mt-4 text-lg text-muted">{tp.segmento.inclusoSub}</p>
          </div>
          <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {tp.segmento.incluso.map((item, i) => {
              const IconeIncluso = [MessagesSquare, Clapperboard, Code2, MessageCircle][i] ?? Check;
              const link = i === 1 ? { href: caminho({ pagina: "studio" }, lang), rotulo: tp.segmento.verStudio } : i === 2 ? { href: caminho({ pagina: "code" }, lang), rotulo: tp.segmento.verCode } : null;
              return (
                <li key={item.titulo} className="card flex flex-col p-6">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary"><IconeIncluso size={18} aria-hidden="true" /></span>
                  <h3 className="mt-4 font-semibold">{item.titulo}</h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-muted">{item.texto}</p>
                  {link && (
                    <Link href={link.href} className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-sky hover:underline">
                      {link.rotulo} <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {!Especial && (
        <>
      {/* Provas */}
      <section className="max-md:hidden border-t border-line" aria-label={lang === "pt" ? "Em números" : tr(lang, "In numbers")}>
        <dl className="mx-auto grid max-w-content gap-px overflow-hidden px-5 py-14 sm:grid-cols-3">
          {s.provas.map((p) => (
            <div key={p.rotulo} className="px-4 py-4 text-center">
              <dt className="sr-only">{p.rotulo}</dt>
              <dd className="text-gradient text-4xl font-semibold tracking-tight sm:text-5xl">{p.valor}</dd>
              <dd className="mx-auto mt-2 max-w-[16rem] text-sm text-muted">{p.rotulo}</dd>
            </div>
          ))}
        </dl>
      </section>

        </>
      )}
      <div className="border-t border-line max-md:hidden">
        <Tabela t={t.table} />
      </div>
      <div className="border-t border-line">
        <Planos t={{ ...t.pricing, title: tp.segmento.planoTitulo }} tc={t.checkout} calc={t.calc} lang={lang} />
      </div>
      <Faq t={{ kicker: s.menu, title: tp.segmento.faqTitulo, items: s.faq }} lang={lang} />
      <div className="max-md:hidden"><ParaQuem lang={lang} sem={segmento} compacto /></div>
      <Final gorro={natalTexto(lang).gorro} t={t.final} planos={caminho({ pagina: "precos" }, lang)} titulo={s.final.titulo} texto={s.final.texto} />
    </Casca>
  );
}
