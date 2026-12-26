import { natalTexto } from "@/lib/natal-texto";
import { tr } from "@/lib/i18n/frases";
import { destacar } from "@/components/ui/Destaque";
import Link from "next/link";
import { ArrowRight, Building2, Check, Code2, ListChecks, Megaphone, Network, ShieldCheck, Users } from "lucide-react";
import Button from "@/components/ui/Button";
import Casca from "./Casca";
import JsonLdPagina from "./JsonLdPagina";
import PlanosEmpresas from "./PlanosEmpresas";
import PainelEmpresaVivo from "./PainelEmpresaVivo";
import QuebraCabecaEmpresa from "./QuebraCabecaEmpresa";
import { base } from "@/lib/idiomas";
import { Garantia, Seguranca } from "@/components/landing/vitrine/Blocos";
import { Final } from "@/components/landing/Footer";
import { COPY } from "@/lib/landing-copy";
import { PAGINAS_COPY } from "@/lib/paginas-copy";
import { EMPRESAS } from "@/lib/empresas-texto";
import { emailContato } from "@/lib/empresa";
import { caminho } from "@/lib/rotas";
import type { Lang } from "@/lib/idiomas";

const ICONES = { setores: Building2, franquias: Network, gestao: Users, marketing: Megaphone, tarefas: ListChecks, sistemas: Code2 } as const;

/**
 * Página "Aura para Empresas". Ordem de venda: promessa → dores → o que a equipe ganha (com atalho para cada tela do app)
 * → planos com compra no site → garantia e segurança → dúvidas → chamada final.
 */
export function PaginaEmpresas({ lang }: { lang: Lang }) {
  const s = EMPRESAS[lang];
  const t = COPY[lang];
  const tp = PAGINAS_COPY[lang];
  const aqui = caminho({ pagina: "empresas" }, lang);
  const migalhas = [
    { nome: tp.migalha.inicio, caminho: caminho({ pagina: "home" }, lang) },
    { nome: s.nome, caminho: aqui },
  ];
  const linkGrupo: Record<string, { href: string; rotulo: string } | undefined> = {
    setores: { href: "/app/empresa", rotulo: s.verApp.setores },
    franquias: { href: "/app/empresa", rotulo: s.verApp.setores },
    marketing: { href: "/app/marketing", rotulo: s.verApp.marketing },
    tarefas: { href: "/app/tarefas", rotulo: s.verApp.tarefas },
    sistemas: { href: caminho({ pagina: "code" }, lang), rotulo: s.verApp.code },
  };
  return (
    <Casca lang={lang} onde={{ pagina: "empresas" }}>
      <JsonLdPagina lang={lang} caminho={aqui} nome={s.meta.title} descricao={s.meta.description} migalhas={migalhas} faq={s.faq.map(([q, a]) => ({ q, a }))} />

      <section className="mesh relative overflow-hidden" aria-labelledby="titulo-pagina">
        <div className="grid-bg pointer-events-none absolute inset-0" aria-hidden="true" />
        <div className="relative mx-auto grid max-w-content items-center gap-10 px-5 pb-16 pt-10 sm:pb-24 sm:pt-16 lg:grid-cols-[1.05fr_0.95fr]">
          <div>
          <nav aria-label={lang === "pt" ? "Trilha" : tr(lang, "Breadcrumb")} className="fade-up text-sm text-muted">
            <Link href={migalhas[0].caminho} className="hover:text-text">{migalhas[0].nome}</Link>
            <span aria-hidden="true"> / </span>
            <span aria-current="page">{s.nome}</span>
          </nav>
          <p className="fade-up mt-8 inline-flex items-center gap-2 text-sm font-medium text-sky"><Building2 size={15} /> {s.kicker}</p>
          <h1 id="titulo-pagina" className="fade-up fade-up-1 mt-3 max-w-3xl text-[2.6rem] font-semibold leading-[1.02] tracking-tightest sm:text-6xl">
            {s.titulo[0]}
            <br />
            <span className="text-gradient">{s.titulo[1]}</span>
          </h1>
          <p className="fade-up fade-up-2 mt-6 max-w-2xl text-lg leading-relaxed text-muted">{s.sub}</p>
          <div className="fade-up fade-up-3 mt-8 flex flex-wrap gap-3">
            <Button size="lg" href="#planos-empresas">{s.ctaPlanos}</Button>
            <Button size="lg" variant="secondary" href="/app/marketing">{s.ctaApp}</Button>
          </div>
          <ul className="fade-up fade-up-3 mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted">
            {s.selos.map((x) => (
              <li key={x} className="flex items-center gap-2"><ShieldCheck size={15} className="text-sky" aria-hidden="true" /> {x}</li>
            ))}
          </ul>
        </div>
          <div className="fade-in"><PainelEmpresaVivo lang={base(lang)} /></div>
          </div>
      </section>

      <section className="max-md:hidden border-t border-line" aria-labelledby="dores-emp">
        <div className="mx-auto max-w-content px-5 py-20">
          <h2 id="dores-emp" className="max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">{destacar(s.doresTitulo)}</h2>
          <ul className="mt-10 grid gap-4 sm:grid-cols-2">
            {s.dores.map((d) => (
              <li key={d.titulo} className="card p-5">
                <p className="font-semibold">{d.titulo}</p>
                <p className="mt-2 text-sm leading-relaxed text-muted">{d.texto}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <div className="max-md:hidden"><QuebraCabecaEmpresa lang={base(lang)} /></div>

      <section className="border-t border-line bg-surface/40" aria-labelledby="grupos-emp">
        <div className="mx-auto max-w-content px-5 py-20">
          <h2 id="grupos-emp" className="max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">{destacar(s.gruposTitulo)}</h2>
          <div className="mt-10 grid gap-5 lg:grid-cols-2">
            {s.grupos.map((g) => {
              const Icone = ICONES[g.id as keyof typeof ICONES] ?? Users;
              const link = linkGrupo[g.id];
              return (
                <div key={g.id} className="card flex flex-col p-6">
                  <p className="flex items-center gap-3 text-lg font-semibold">
                    <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary/15 text-sky"><Icone size={18} /></span>
                    {g.titulo}
                  </p>
                  <ul className="mt-5 flex-1 space-y-4">
                    {g.itens.map((i) => (
                      <li key={i.titulo} className="flex gap-2.5">
                        <Check size={16} className="mt-1 shrink-0 text-sky" aria-hidden="true" />
                        <span><span className="font-medium">{i.titulo}.</span> <span className="text-sm leading-relaxed text-muted">{i.texto}</span></span>
                      </li>
                    ))}
                  </ul>
                  {link && (
                    <Link href={link.href} className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-sky hover:underline">
                      {link.rotulo} <ArrowRight size={14} aria-hidden="true" />
                    </Link>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <PlanosEmpresas t={s} tc={t.checkout} tp={t.pricing} calc={t.calc} lang={lang} contato={emailContato()} />

      <Garantia lang={lang} />
      <div className="max-md:hidden"><Seguranca lang={lang} /></div>

      <section className="border-t border-line" aria-labelledby="faq-emp">
        <div className="mx-auto max-w-3xl px-5 py-20">
          <h2 id="faq-emp" className="text-3xl font-semibold tracking-tight">{destacar(s.faqTitulo)}</h2>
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

      <Final gorro={natalTexto(lang).gorro} t={t.final} planos="#planos-empresas" titulo={s.finalTitulo} texto={s.finalTexto} />
    </Casca>
  );
}
