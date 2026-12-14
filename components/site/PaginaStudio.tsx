import Link from "next/link";
import { Clapperboard, Coins, Download, Sparkles, Volume2, Image as ImageIcon } from "lucide-react";
import Button from "@/components/ui/Button";
import Casca from "./Casca";
import JsonLdPagina from "./JsonLdPagina";
import PlanosStudio from "@/components/studio/PlanosStudio";
import GuardarIndicacao from "@/components/studio/GuardarIndicacao";
import { PAGINAS_COPY } from "@/lib/paginas-copy";
import { caminho } from "@/lib/rotas";
import { creditosDoVideo, MODELOS_STUDIO } from "@/lib/studio";
import { STUDIO_TEXTO } from "@/lib/studio-texto";
import { base, type Lang } from "@/lib/idiomas";

const ICONES = [Sparkles, Clapperboard, Coins, Download];

/** Página do Aura Studio no site: o que é, como funciona, as IAs de vídeo, planos e perguntas. */
export function PaginaStudio({ lang }: { lang: Lang }) {
  // O Studio por dentro (textos, modelos) existe em português e inglês; os outros idiomas usam o inglês.
  const lb = base(lang);
  const T = STUDIO_TEXTO[lb];
  const s = T.site;
  const tp = PAGINAS_COPY[lang];
  const aqui = caminho({ pagina: "studio" }, lang);
  const migalhas = [
    { nome: tp.migalha.inicio, caminho: caminho({ pagina: "home" }, lang) },
    { nome: s.nome, caminho: aqui },
  ];
  return (
    <Casca lang={lang} onde={{ pagina: "studio" }}>
      <GuardarIndicacao />
      <JsonLdPagina lang={lang} caminho={aqui} nome={s.meta.title} descricao={s.meta.description} migalhas={migalhas} faq={s.faq.map(([q, a]) => ({ q, a }))} />

      <section className="mesh relative overflow-hidden" aria-labelledby="titulo-pagina">
        <div className="grid-bg pointer-events-none absolute inset-0" aria-hidden="true" />
        <div className="relative mx-auto max-w-content px-5 pb-16 pt-10 sm:pb-24 sm:pt-16">
          <nav aria-label={lang === "pt" ? "Trilha" : "Breadcrumb"} className="text-sm text-muted">
            <Link href={migalhas[0].caminho} className="hover:text-text">{migalhas[0].nome}</Link>
            <span aria-hidden="true"> / </span>
            <span aria-current="page">{s.nome}</span>
          </nav>
          <p className="mt-8 inline-flex items-center gap-2 text-sm font-medium text-sky">
            <Clapperboard size={15} /> {s.kicker}
            <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] text-primary">{T.selo}</span>
          </p>
          <h1 id="titulo-pagina" className="mt-3 max-w-3xl text-4xl font-semibold tracking-tightest sm:text-6xl">{s.titulo}</h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-muted">{s.sub}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button size="lg" href="/app/studio">{s.cta}</Button>
            <Button size="lg" variant="secondary" href="#planos-studio">{s.ctaPlanos}</Button>
          </div>
          <p className="mt-4 text-sm text-muted">{T.planos.teste}</p>
        </div>
      </section>

      <section className="border-t border-line" aria-labelledby="como-studio">
        <div className="mx-auto max-w-content px-5 py-20">
          <h2 id="como-studio" className="text-3xl font-semibold tracking-tight sm:text-4xl">{s.comoTitulo}</h2>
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

      <section className="border-t border-line" aria-labelledby="recursos-studio">
        <div className="mx-auto max-w-content px-5 py-20">
          <h2 id="recursos-studio" className="text-3xl font-semibold tracking-tight sm:text-4xl">{s.recursosTitulo}</h2>
          <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {s.recursos.map(([titulo, texto]) => (
              <li key={titulo} className="card p-5">
                <p className="font-semibold">{titulo}</p>
                <p className="mt-2 text-sm leading-relaxed text-muted">{texto}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="border-t border-line" aria-labelledby="modelos-studio">
        <div className="mx-auto max-w-content px-5 py-20">
          <h2 id="modelos-studio" className="text-3xl font-semibold tracking-tight sm:text-4xl">{s.modelosTitulo}</h2>
          <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {MODELOS_STUDIO.map((m) => {
              const d = m.duracoes[0];
              return (
                <li key={m.id} className="card flex flex-col p-5">
                  <div className="flex items-center justify-between">
                    <p className="font-semibold">{m.nome}</p>
                    {m.selo && <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">{m.selo[lb]}</span>}
                  </div>
                  <p className="text-xs text-muted">{m.empresa} · {m.resolucao}</p>
                  <p className="mt-3 text-sm leading-relaxed text-muted">{m.desc[lb]}</p>
                  <div className="mt-auto flex flex-wrap gap-2 pt-4 text-[11px] text-muted">
                    <span className="inline-flex items-center gap-1 rounded-full border border-line px-2 py-0.5"><Coins size={11} /> {d} s = {creditosDoVideo(m, d, m.som)} {lb === "en" ? "credits" : "créditos"}</span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-line px-2 py-0.5"><ImageIcon size={11} /> {lb === "en" ? "text or photo" : "texto ou foto"}</span>
                    {m.som && <span className="inline-flex items-center gap-1 rounded-full border border-line px-2 py-0.5"><Volume2 size={11} /> {lb === "en" ? "sound" : "som"}</span>}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      <section id="planos-studio" className="scroll-mt-20 border-t border-line" aria-label={T.planos.titulo}>
        <div className="mx-auto max-w-content px-5 py-20">
          <PlanosStudio lang={lb} />
        </div>
      </section>

      <section className="border-t border-line" aria-labelledby="faq-studio">
        <div className="mx-auto max-w-3xl px-5 py-20">
          <h2 id="faq-studio" className="text-3xl font-semibold tracking-tight">{s.faqTitulo}</h2>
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
    </Casca>
  );
}
