import { natalTexto } from "@/lib/natal-texto";
import { tr } from "@/lib/i18n/frases";
import { destacar } from "@/components/ui/Destaque";
import { base } from "@/lib/idiomas";
import Link from "next/link";
import { COPY, type Lang } from "@/lib/landing-copy";
import { PAGINAS_COPY } from "@/lib/paginas-copy";
import { caminho } from "@/lib/rotas";
import ComoFunciona from "@/components/landing/ComoFunciona";
import Diferenciais from "@/components/landing/Diferenciais";
import Comparar from "@/components/landing/Comparar";
import Calculadora from "@/components/landing/Calculadora";
import Tabela from "@/components/landing/Tabela";
import Planos from "@/components/landing/Planos";
import Faq from "@/components/landing/Faq";
import { Final } from "@/components/landing/Footer";
import Casca from "./Casca";
import JsonLdPagina from "./JsonLdPagina";
import ParaQuem from "./ParaQuem";
import PainelRaioX from "./PainelRaioX";
import RoteadorAoVivo from "./RoteadorAoVivo";
import ArenaAoVivo from "./ArenaAoVivo";
import MoedasIA from "@/components/landing/vitrine/MoedasIA";
import Economize from "@/components/landing/vitrine/Economize";
import { VITRINE } from "@/lib/vitrine-copy";
import type { ReactNode } from "react";

/** Cabeçalho das páginas internas: trilha + título (o único h1 da página) + resumo. */
export function Cabecalho({ lang, nome, kicker, titulo, sub, visual }: { lang: Lang; nome: string; kicker: string; titulo: string; sub: string; visual?: ReactNode }) {
  const tp = PAGINAS_COPY[lang];
  return (
    <section className="mesh relative overflow-hidden" aria-labelledby="titulo-pagina">
      <div className="grid-bg pointer-events-none absolute inset-0" aria-hidden="true" />
      <div className={`relative mx-auto grid max-w-content items-center gap-10 px-5 pb-14 pt-10 sm:pb-20 sm:pt-16 ${visual ? "lg:grid-cols-[1fr_1fr]" : ""}`}>
        <div>
        <nav aria-label={lang === "pt" ? "Trilha" : tr(lang, "Breadcrumb")} className="text-sm text-muted">
          <Link href={caminho({ pagina: "home" }, lang)} className="hover:text-text">{tp.migalha.inicio}</Link>
          <span aria-hidden="true"> / </span>
          <span aria-current="page">{nome}</span>
        </nav>
        <p className="mt-8 text-sm font-medium text-sky">{kicker}</p>
        <h1 id="titulo-pagina" className="mt-3 max-w-3xl text-4xl font-semibold tracking-tightest sm:text-6xl">{destacar(titulo)}</h1>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-muted">{sub}</p>
        </div>
        {visual && <div className="fade-in">{visual}</div>}
      </div>
    </section>
  );
}

export const migalhas = (lang: Lang, nome: string, aqui: string) => [
  { nome: PAGINAS_COPY[lang].migalha.inicio, caminho: caminho({ pagina: "home" }, lang) },
  { nome, caminho: aqui },
];

export function PaginaComo({ lang }: { lang: Lang }) {
  const t = COPY[lang];
  const tp = PAGINAS_COPY[lang];
  const aqui = caminho({ pagina: "como" }, lang);
  return (
    <Casca lang={lang} onde={{ pagina: "como" }}>
      <JsonLdPagina lang={lang} caminho={aqui} nome={tp.como.meta.title} descricao={tp.como.meta.description} migalhas={migalhas(lang, tp.nav.produto, aqui)} />
      <Cabecalho lang={lang} nome={tp.nav.produto} kicker={tp.como.kicker} titulo={tp.como.titulo} sub={tp.como.sub} visual={<RoteadorAoVivo lang={base(lang)} />} />
      <ComoFunciona t={t.what} />
      <PainelRaioX t={tp.como.painel} lang={base(lang)} />
      <div className="max-md:hidden"><Diferenciais t={t.diff} /></div>
      <div className="max-md:hidden"><Comparar t={t.compare} /></div>
      <div className="max-md:hidden"><ParaQuem lang={lang} /></div>
      <Final gorro={natalTexto(lang).gorro} t={t.final} planos={caminho({ pagina: "precos" }, lang)} />
    </Casca>
  );
}

export function PaginaPrecos({ lang }: { lang: Lang }) {
  const t = COPY[lang];
  const tp = PAGINAS_COPY[lang];
  const aqui = caminho({ pagina: "precos" }, lang);
  const u = tp.precos;
  return (
    <Casca lang={lang} onde={{ pagina: "precos" }}>
      <JsonLdPagina lang={lang} caminho={aqui} nome={u.meta.title} descricao={u.meta.description} migalhas={migalhas(lang, tp.nav.precos, aqui)} faq={t.faq.items} />
      <h1 className="sr-only">{u.meta.title}</h1>
      {/* Quem abre "Preços" quer ver os planos: eles vêm primeiro, a vitrine das IAs depois da economia. */}
      <Planos t={t.pricing} tc={t.checkout} calc={t.calc} lang={lang} />
      <Economize lang={lang} />
      <div className="max-md:hidden"><MoedasIA t={VITRINE[lang].modelos} planos="#planos" /></div>
      <section className="border-t border-line" aria-labelledby="uso-titulo">
        <div className="mx-auto max-w-content px-5 py-20 sm:py-24">
          <h2 id="uso-titulo" className="text-3xl font-semibold tracking-tight sm:text-4xl">{destacar(u.usoTitulo)}</h2>
          <p className="mt-4 max-w-3xl text-lg text-muted">{u.usoSub}</p>
          {/* Celular: um cartão por plano */}
          <ul className="mt-10 grid gap-3 sm:hidden">
            {u.usoColunas.slice(1).map((plano, p) => (
              <li key={plano} className={`card p-5 ${p === 1 ? "border-primary/50" : ""}`}>
                <p className={`font-semibold ${p === 1 ? "text-sky" : ""}`}>{plano}</p>
                <dl className="mt-3 grid gap-2 text-sm">
                  {u.usoLinhas.map((l) => (
                    <div key={l[0]} className="flex justify-between gap-4 border-t border-line pt-2">
                      <dt className="text-muted">{l[0]}</dt>
                      <dd className="shrink-0 text-right font-medium">{l[p + 1]}</dd>
                    </div>
                  ))}
                </dl>
              </li>
            ))}
          </ul>
          <div className="mt-10 hidden overflow-x-auto rounded-2xl border border-line sm:block">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-surface/60">
                <tr>
                  {u.usoColunas.map((c, i) => (
                    <th key={i} scope="col" className={`px-5 py-4 font-semibold ${i === 2 ? "text-sky" : ""}`}>{c}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {u.usoLinhas.map((l) => (
                  <tr key={l[0]}>
                    <th scope="row" className="px-5 py-4 font-medium">{l[0]}</th>
                    {l.slice(1).map((c, i) => (
                      <td key={i} className={`px-5 py-4 text-muted ${i === 1 ? "bg-primary/5 text-text" : ""}`}>{c}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 text-sm text-muted">{u.usoNota}</p>
        </div>
      </section>
      <div className="max-md:hidden"><Calculadora t={t.calc} lang={lang} /></div>
      <Faq t={t.faq} lang={lang} />
      <Final gorro={natalTexto(lang).gorro} t={t.final} planos="#planos" />
    </Casca>
  );
}

export function PaginaComparar({ lang }: { lang: Lang }) {
  const t = COPY[lang];
  const tp = PAGINAS_COPY[lang];
  const aqui = caminho({ pagina: "comparar" }, lang);
  const c = tp.comparar;
  return (
    <Casca lang={lang} onde={{ pagina: "comparar" }}>
      <JsonLdPagina lang={lang} caminho={aqui} nome={c.meta.title} descricao={c.meta.description} migalhas={migalhas(lang, tp.nav.comparar, aqui)} />
      <Cabecalho lang={lang} nome={tp.nav.comparar} kicker={c.kicker} titulo={c.titulo} sub={c.sub} visual={<ArenaAoVivo t={t.compare} lang={base(lang)} />} />
      <Tabela t={t.table} />
      <Calculadora t={t.calc} lang={lang} />
      <Comparar t={t.compare} />
      <div className="max-md:hidden"><ParaQuem lang={lang} /></div>
      <Final gorro={natalTexto(lang).gorro} t={t.final} planos={caminho({ pagina: "precos" }, lang)} />
    </Casca>
  );
}
