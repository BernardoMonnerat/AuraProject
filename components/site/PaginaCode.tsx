import { natalTexto } from "@/lib/natal-texto";
import { tr } from "@/lib/i18n/frases";
import { destacar } from "@/components/ui/Destaque";
import Link from "next/link";
import { ArrowRight, Check, Code2, Eye, MessageSquareText, Rocket, Sparkles } from "lucide-react";
import Button from "@/components/ui/Button";
import Casca from "./Casca";
import JsonLdPagina from "./JsonLdPagina";
import PreviaCodeLoop from "./PreviaCodeLoop";
import LightwellCaseOrbit from "@/components/ui/lightwell-case-orbit";
import { exemplosCode, ROTULOS_ORBITA } from "@/lib/code-exemplos";
import Planos from "@/components/landing/Planos";
import { Final } from "@/components/landing/Footer";
import { COPY } from "@/lib/landing-copy";
import { PAGINAS_COPY } from "@/lib/paginas-copy";
import { CODE_SITE } from "@/lib/code-site-texto";
import { comPrecos } from "@/lib/natal";
import { caminho } from "@/lib/rotas";
import { base, type Lang } from "@/lib/idiomas";

const ICONES = [MessageSquareText, Code2, Eye, Rocket];

/**
 * Página do Aura Code no site. Estrutura de venda: promessa com a prévia rodando → como funciona → recursos →
 * ideias de pedido → valor (vem no plano, sem assinatura à parte) → planos com compra no site → dúvidas → chamada final.
 */
export function PaginaCode({ lang }: { lang: Lang }) {
  const lb = base(lang);
  const s = lb === "pt" ? comPrecos(CODE_SITE.pt) : tr(lang, CODE_SITE.en);
  const t = COPY[lang];
  const tp = PAGINAS_COPY[lang];
  const aqui = caminho({ pagina: "code" }, lang);
  const precos = caminho({ pagina: "precos" }, lang);
  const migalhas = [
    { nome: tp.migalha.inicio, caminho: caminho({ pagina: "home" }, lang) },
    { nome: s.nome, caminho: aqui },
  ];
  return (
    <Casca lang={lang} onde={{ pagina: "code" }}>
      <JsonLdPagina lang={lang} caminho={aqui} nome={s.meta.title} descricao={s.meta.description} migalhas={migalhas} faq={s.faq.map(([q, a]) => ({ q, a }))} />

      <section className="mesh relative overflow-hidden" aria-labelledby="titulo-pagina">
        <div className="grid-bg pointer-events-none absolute inset-0" aria-hidden="true" />
        <div className="relative mx-auto grid max-w-content items-center gap-12 px-5 pb-16 pt-10 sm:pb-24 sm:pt-16 lg:grid-cols-[0.95fr_1.05fr]">
          <div>
            <nav aria-label={lang === "pt" ? "Trilha" : tr(lang, "Breadcrumb")} className="fade-up text-sm text-muted">
              <Link href={migalhas[0].caminho} className="hover:text-text">{migalhas[0].nome}</Link>
              <span aria-hidden="true"> / </span>
              <span aria-current="page">{s.nome}</span>
            </nav>
            <p className="fade-up mt-8 inline-flex items-center gap-2 text-sm font-medium text-sky">
              <Code2 size={15} /> {s.kicker}
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] text-primary">{s.selo}</span>
            </p>
            <h1 id="titulo-pagina" className="fade-up fade-up-1 mt-3 text-[2.6rem] font-semibold leading-[1.02] tracking-tightest sm:text-6xl">
              {s.titulo[0]}
              <br />
              <span className="text-gradient">{s.titulo[1]}</span>
            </h1>
            <p className="fade-up fade-up-2 mt-6 max-w-xl text-lg leading-relaxed text-muted">{s.sub}</p>
            <div className="fade-up fade-up-3 mt-8 flex flex-wrap gap-3">
              <Button size="lg" href="/app/code">{s.cta}</Button>
              <Button size="lg" variant="secondary" href="#planos">{s.ctaPlanos}</Button>
            </div>
            <p className="fade-up fade-up-3 mt-4 text-sm text-muted">{s.nota}</p>
          </div>
          <div className="fade-in">
            <PreviaCodeLoop lang={lb} pedido={s.pedido} selo={s.ilustrativo} endereco={lb === "pt" ? "casa-de-pedra.aura.site" : "stone-house.aura.site"} />
          </div>
        </div>
      </section>

      <section className="border-t border-line" aria-labelledby="como-code">
        <div className="mx-auto max-w-content px-5 py-20">
          <h2 id="como-code" className="max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">{destacar(s.comoTitulo)}</h2>
          <ol className="mt-10 grid gap-4 md:grid-cols-4">
            {s.passos.map(([titulo, texto], i) => {
              const Icone = ICONES[i];
              return (
                <li key={titulo} className="card p-5">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary"><Icone size={18} /></span>
                  <p className="mt-4 font-semibold">{i + 1}. {titulo}</p>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{texto}</p>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      <section className="border-t border-line bg-surface/40" aria-labelledby="recursos-code">
        <div className="mx-auto max-w-content px-5 py-20">
          <h2 id="recursos-code" className="max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">{destacar(s.recursosTitulo)}</h2>
          <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {s.recursos.map(([titulo, texto]) => (
              <li key={titulo} className="card p-5">
                <p className="flex items-center gap-2 font-semibold"><Check size={16} className="text-sky" aria-hidden="true" /> {titulo}</p>
                <p className="mt-2 text-sm leading-relaxed text-muted">{texto}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mesh overflow-x-clip border-t border-line" aria-labelledby="ideias-code">
        <div className="mx-auto max-w-content px-5 pb-10 pt-20">
          <h2 id="ideias-code" className="text-3xl font-semibold tracking-tight sm:text-4xl">{destacar(s.ideiasTitulo)}</h2>
          <p className="mt-3 max-w-2xl text-muted">{lb === "pt" ? "Escolha um tipo de site, veja o pedido de exemplo e o que a Aura monta a partir dele." : tr(lang, "Pick a kind of site, see the sample request and what Aura builds from it.")}</p>
        </div>
        <div className="mx-auto max-w-[1400px] px-3 sm:px-5">
          <div className="overflow-hidden rounded-4xl border border-sky/20 shadow-[0_30px_80px_-30px_rgba(192,31,53,.55)]">
            <LightwellCaseOrbit height="clamp(640px, 86svh, 780px)" cases={exemplosCode(lb, (x) => tr(lang, x))} labels={lb === "pt" ? ROTULOS_ORBITA.pt : tr(lang, ROTULOS_ORBITA.en)} ctaHref="/app/code" />
          </div>
          <p className="mt-3 text-center text-xs text-muted">{lb === "pt" ? "Fotos ilustrativas (Unsplash). Os pedidos são exemplos do que você pode escrever." : tr(lang, "Illustrative photos (Unsplash). The requests are examples of what you can write.")}</p>
        </div>
        <div className="mx-auto max-w-content px-5 pb-20 pt-10">
          <ul className="flex flex-wrap gap-3">
            {s.ideias.map((ideia) => (
              <li key={ideia}>
                <Link href="/app/code" className="inline-flex items-center gap-2 rounded-2xl border border-line bg-surface px-4 py-2 text-left text-sm transition-colors hover:border-primary/50 hover:text-primary">
                  <Sparkles size={14} className="text-sky" aria-hidden="true" /> {ideia}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="border-t border-line" aria-labelledby="valor-code">
        <div className="mx-auto max-w-content px-5 py-20">
          <div className="noite-aura relative overflow-hidden rounded-4xl border border-white/10 p-8 text-white sm:p-12">
            <h2 id="valor-code" className="max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">{destacar(s.valorTitulo)}</h2>
            <p className="mt-4 max-w-2xl text-lg text-blue-100/80">{s.valorTexto}</p>
            <ul className="mt-8 grid gap-3 sm:grid-cols-2">
              {s.valorItens.map((item) => (
                <li key={item} className="flex items-start gap-2 text-blue-50">
                  <Check size={18} className="mt-0.5 shrink-0 text-[#f4cf7e]" aria-hidden="true" /> {item}
                </li>
              ))}
            </ul>
            <a href="#planos" className="mt-8 inline-flex h-12 items-center gap-2 rounded-xl bg-white px-6 font-medium text-[#0f3a2e] hover:bg-blue-50">
              {s.valorCta} <ArrowRight size={16} aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>

      <div className="border-t border-line">
        <Planos t={t.pricing} tc={t.checkout} calc={t.calc} lang={lang} />
      </div>

      <section className="border-t border-line" aria-labelledby="faq-code">
        <div className="mx-auto max-w-3xl px-5 py-20">
          <h2 id="faq-code" className="text-3xl font-semibold tracking-tight">{destacar(s.faqTitulo)}</h2>
          <div className="mt-8 divide-y divide-line rounded-2xl border border-line">
            {s.faq.map(([q, a]) => (
              <details key={q} className="group p-5">
                <summary className="cursor-pointer list-none font-medium marker:hidden">{q}</summary>
                <p className="mt-3 text-sm leading-relaxed text-muted">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <Final gorro={natalTexto(lang).gorro} t={t.final} planos={precos} titulo={s.finalTitulo} texto={s.finalTexto} />
    </Casca>
  );
}
