import { tr } from "@/lib/i18n/frases";
import { destacar } from "@/components/ui/Destaque";
import Link from "next/link";
import { Clapperboard, Coins, Download, Sparkles, Volume2, Image as ImageIcon, Timer } from "lucide-react";
import Button from "@/components/ui/Button";
import Casca from "./Casca";
import JsonLdPagina from "./JsonLdPagina";
import PlanosStudio from "@/components/studio/PlanosStudio";
import GuardarIndicacao from "@/components/studio/GuardarIndicacao";
import { PAGINAS_COPY } from "@/lib/paginas-copy";
import { caminho } from "@/lib/rotas";
import { creditosDoVideo, logoDaIaStudio, MODELOS_STUDIO } from "@/lib/studio";
import { STUDIO_TEXTO } from "@/lib/studio-texto";
import { base, type Lang } from "@/lib/idiomas";
import { GlazeLanding, type ChaveiroIa } from "@/components/ui/glaze-motion-landing";

/** IAs dos pingentes do chaveiro e da faixa (símbolos em public/providers/studio). */
const IAS_DO_STUDIO: ChaveiroIa[] = [
  { nome: "Seedance", logo: "/providers/studio/bytedance-color.svg" },
  { nome: "Kling", logo: "/providers/studio/kling-color.svg" },
  { nome: "Veo", logo: "/providers/studio/google-color.svg" },
  { nome: "Hailuo", logo: "/providers/studio/hailuo-color.svg" },
  { nome: "Nano Banana", logo: "/providers/studio/nanobanana-color.svg" },
];
/** Clipes da linha do tempo: as fotos de exemplo (ilustrativas) e o símbolo da Aura. */
const CLIPES = ["/exemplos/imagem-1.webp", "/exemplos/imagem-2.webp", "/exemplos/imagem-3.webp", "/exemplos/imagem-4.webp", "/marca/aura-a-512.webp"];

const ICONES = [Sparkles, Clapperboard, Coins, Download];

/** Página do Aura Studio no site: o que é, como funciona, as IAs de vídeo, planos e perguntas. */
export function PaginaStudio({ lang }: { lang: Lang }) {
  // O Studio por dentro (textos, modelos) existe em português e inglês; os outros idiomas usam o inglês.
  const lb = base(lang);
  const T = lb === "pt" ? STUDIO_TEXTO.pt : tr(lang, STUDIO_TEXTO.en);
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

      <GlazeLanding
        ias={IAS_DO_STUDIO}
        clipes={CLIPES}
        faixa={s.vitrine.faixa}
        chaveiro={s.vitrine.chaveiro}
        frase={s.vitrine.frase}
        pausar={s.vitrine.pausar}
        continuar={s.vitrine.continuar}
        ilustrativa={s.vitrine.ilustrativa}
        topo={
          <div className="mx-auto grid max-w-content items-end gap-8 px-5 pb-12 sm:pb-16 lg:grid-cols-[1.35fr_1fr]">
            <div>
              <nav aria-label={lang === "pt" ? "Trilha" : tr(lang, "Breadcrumb")} className="glaze-entra text-sm text-muted">
                <Link href={migalhas[0].caminho} className="hover:text-text">{migalhas[0].nome}</Link>
                <span aria-hidden="true"> / </span>
                <span aria-current="page">{s.nome}</span>
              </nav>
              <p className="glaze-entra mt-5 inline-flex items-center gap-2 text-sm font-medium text-sky">
                <Clapperboard size={15} /> {s.kicker}
                <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] text-primary">{T.selo}</span>
              </p>
              <h1 id="titulo-pagina" className="glaze-entra glaze-entra-2 mt-3 text-5xl font-semibold leading-[0.98] tracking-tightest sm:text-7xl">
                {destacar(s.titulo)}
              </h1>
            </div>
            <div className="glaze-entra glaze-entra-3">
              <p className="text-lg leading-relaxed text-muted">{s.sub}</p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Button size="lg" href="/app/studio">{s.cta}</Button>
                <Button size="lg" variant="secondary" href="#planos-studio">{s.ctaPlanos}</Button>
              </div>
              <p className="mt-4 text-sm text-muted">{T.planos.teste}</p>
            </div>
          </div>
        }
      />

      <section className="border-t border-line" aria-labelledby="como-studio">
        <div className="mx-auto max-w-content px-5 py-20">
          <h2 id="como-studio" className="text-3xl font-semibold tracking-tight sm:text-4xl">{destacar(s.comoTitulo)}</h2>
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
          <h2 id="recursos-studio" className="text-3xl font-semibold tracking-tight sm:text-4xl">{destacar(s.recursosTitulo)}</h2>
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

      <section className="max-md:hidden border-t border-line" aria-labelledby="modelos-studio">
        <div className="mx-auto max-w-content px-5 py-20">
          <h2 id="modelos-studio" className="text-3xl font-semibold tracking-tight sm:text-4xl">{destacar(s.modelosTitulo)}</h2>
          <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {MODELOS_STUDIO.map((m) => {
              const d = m.duracoes.includes(5) ? 5 : m.id === "veo" ? 8 : m.duracoes[0];
              const ate = m.duracoes[m.duracoes.length - 1];
              return (
                <li key={m.id} className="card flex flex-col p-5">
                  <div className="flex items-center justify-between">
                    <p className="flex items-center gap-2 font-semibold">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={logoDaIaStudio(m.id)} alt="" width={22} height={22} className="shrink-0" />{m.nome}</p>
                    {m.selo && <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">{lb === "pt" ? m.selo.pt : tr(lang, m.selo.en)}</span>}
                  </div>
                  <p className="text-xs text-muted">{m.empresa} · {m.resolucao}</p>
                  <p className="mt-3 text-sm leading-relaxed text-muted">{lb === "pt" ? m.desc.pt : tr(lang, m.desc.en)}</p>
                  <div className="mt-auto flex flex-wrap gap-2 pt-4 text-[11px] text-muted">
                    <span className="inline-flex items-center gap-1 rounded-full border border-line px-2 py-0.5"><Coins size={11} /> {d} s = {creditosDoVideo(m, d, m.som)} {lb === "en" ? tr(lang, "credits") : "créditos"}</span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-line px-2 py-0.5"><Timer size={11} /> {m.duracoes.length > 3 ? `${m.duracoes[0]}–${ate} s` : m.duracoes.map((x) => `${x}`).join(" · ") + " s"}</span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-line px-2 py-0.5"><ImageIcon size={11} /> {lb === "en" ? tr(lang, "text or photo") : "texto ou foto"}</span>
                    {m.som && <span className="inline-flex items-center gap-1 rounded-full border border-line px-2 py-0.5"><Volume2 size={11} /> {lb === "en" ? tr(lang, "sound") : "som"}</span>}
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
          <h2 id="faq-studio" className="text-3xl font-semibold tracking-tight">{destacar(s.faqTitulo)}</h2>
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
