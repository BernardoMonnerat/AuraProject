"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ArrowUp, CheckCircle2, Circle, Clapperboard, Code2, Coffee, Columns3, Droplets, FileCode2, FileText, Headphones, Home, ImageIcon, Layers,
  Loader2, Mic, MoreHorizontal, Paperclip, Pause, Pin, Play, Plus, Search, Share, SquarePen, SprayCan,
} from "lucide-react";
import type { Demo } from "@/lib/demo-copy";
import { ContainerScroll } from "@/components/ui/container-scroll-animation";

type Cena = "chat" | "imagem" | "code";
const CENAS: Cena[] = ["chat", "imagem", "code"];

/** Tempo de cada parte da cena, em milissegundos. */
const T = { letra: 26, maxDigitar: 2400, passo: 1250, resultado: 2200, pausa: 5200 };

/** Tempo a mais no resultado do Code: a prévia do site rola sozinha e o filme anda junto. */
const ROLAGEM_CODE = { espera: 500, duracao: 13000, extra: 12000 };

function linhaDoTempo(pedido: string, passos: number, extra = 0) {
  const digitar = Math.min(T.maxDigitar, pedido.length * T.letra);
  const enviar = digitar + 350;
  const intro = enviar + 700;
  const passo0 = intro + 900;
  const resultado = passo0 + passos * T.passo;
  const fim = resultado + T.resultado + extra;
  return { digitar, enviar, intro, passo0, resultado, fim, total: fim + T.pausa };
}

/* --------------------------------------------------------------- peças pequenas */

const ICONES_FOTO = [SprayCan, Droplets, Coffee, Headphones];
const FUNDOS_FOTO = [
  "linear-gradient(150deg,#e9dcc6,#c9b08a 60%,#8a6f4b)",
  "linear-gradient(150deg,#cfe3d2,#6f9e7a 55%,#2f5a3d)",
  "linear-gradient(150deg,#f0d6b4,#b8834f 55%,#5b3a1e)",
  "linear-gradient(150deg,#fde2ea,#f4b7c8 55%,#d98aa3)",
];

/**
 * Uma foto do exemplo de imagens. Com `src` mostra a foto de public/exemplos (feitas com a IA do Canva, por isso o selo
 * "Imagem ilustrativa": não foram geradas pelo Nano Banana da Aura);
 * sem ela, um quadro com cor e ícone do produto (nunca uma foto que a Aura não fez).
 */
export function FotoExemplo({ i, src, rotulo, selo, visivel = true, className = "" }: { i: number; src?: string; rotulo: string; selo?: string; visivel?: boolean; className?: string }) {
  const Icone = ICONES_FOTO[i % 4];
  return (
    <div
      className={`overflow-hidden rounded-xl transition-all duration-700 ${visivel ? "scale-100 opacity-100 blur-0" : "scale-95 opacity-0 blur-sm"} ${className}`}
      style={{ background: FUNDOS_FOTO[i % 4] }}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <>
          <img src={src} alt={rotulo} loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
          {selo && <span className="absolute bottom-1.5 right-1.5 rounded bg-black/45 px-1.5 py-0.5 text-[9px] font-medium text-white/85 backdrop-blur-sm">{selo}</span>}
        </>
      ) : (
        <div className="absolute inset-0 grid place-items-center">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/35 text-white shadow-lg backdrop-blur-sm">
            <Icone size={22} aria-hidden="true" />
          </span>
          <span className="absolute bottom-2 left-2 rounded-md bg-black/25 px-1.5 py-0.5 text-[10px] text-white">{rotulo}</span>
        </div>
      )}
    </div>
  );
}

function Passo({ texto, estado }: { texto: string; estado: "feito" | "agora" | "depois" }) {
  return (
    <li className={`flex items-center gap-2.5 text-[13px] transition-colors duration-300 ${estado === "depois" ? "text-muted/60" : estado === "agora" ? "text-text" : "text-muted"}`}>
      {estado === "feito" ? (
        <CheckCircle2 size={16} className="shrink-0 text-primary" aria-hidden="true" />
      ) : estado === "agora" ? (
        <Loader2 size={16} className="shrink-0 animate-spin text-sky" aria-hidden="true" />
      ) : (
        <Circle size={16} className="shrink-0 opacity-50" aria-hidden="true" />
      )}
      {texto}
    </li>
  );
}

function aparece(ms: number, desde: number, extra = "") {
  return `transition-all duration-500 ${ms >= desde ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-2 opacity-0"} ${extra}`;
}

/* --------------------------------------------------------------- resultados de cada cena */

function ResultadoChat({ t, ms, inicio }: { t: Demo["cenas"]["chat"]; ms: number; inicio: number }) {
  return (
    <ol className="mt-4 space-y-2.5">
      {t.resposta.map(([titulo, texto], i) => (
        <li key={titulo} className={aparece(ms, inicio + i * 550, "rounded-xl border border-line bg-ink/[0.03] px-3.5 py-2.5 text-[13px] leading-relaxed")}>
          <span className="font-semibold text-text">
            {i + 1}. {titulo}:
          </span>{" "}
          <span className="text-muted">{texto}</span>
        </li>
      ))}
    </ol>
  );
}

function ResultadoImagem({ t, itens, selo, fotos, ms, inicio }: { t: Demo["cenas"]["imagem"]; itens: string[]; selo: string; fotos: string[] | null; ms: number; inicio: number }) {
  return (
    <div className="mt-4">
      <div className="grid max-w-xl grid-cols-2 gap-2">
        {itens.map((r, i) => (
          <FotoExemplo key={r} i={i} src={fotos?.[i]} rotulo={r} selo={selo} visivel={ms >= inicio + i * 380} className="relative aspect-video" />
        ))}
      </div>
      <p className={aparece(ms, inicio + 1700, "mt-3 text-[13px] text-muted")}>{t.pronto}</p>
    </div>
  );
}

/**
 * Prévia do site que o Code "montou": a página /exemplos/casa-de-pedra (components/ui/stone-house-scroll-hero.tsx)
 * num iframe de 1280×720 reduzido para caber, rolado por aqui conforme a cena anda. O filme do site avança com essa
 * rolagem. A pessoa não mexe na prévia (é parte do "vídeo"); o selo avisa que é um exemplo.
 */
export function PreviaRolando({ lang, progresso }: { lang: "pt" | "en"; progresso: number }) {
  const caixa = useRef<HTMLDivElement>(null);
  const quadro = useRef<HTMLIFrameElement>(null);
  const [escala, setEscala] = useState(0.4);
  useEffect(() => {
    const el = caixa.current;
    if (!el) return;
    const medir = () => setEscala(el.clientWidth / 1280);
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  useEffect(() => {
    try {
      const w = quadro.current?.contentWindow;
      const trecho = w?.document.querySelector<HTMLElement>(".sh-segment");
      if (!w || !trecho) return;
      w.scrollTo(0, Math.max(0, trecho.offsetHeight - w.innerHeight) * progresso);
    } catch {
      // A prévia ainda está carregando.
    }
  }, [progresso]);
  return (
    <div ref={caixa} className="relative aspect-video w-full overflow-hidden bg-[#11100d]">
      <iframe
        ref={quadro}
        src={`/exemplos/casa-de-pedra?embed=1&lang=${lang}`}
        title="Casa de Pedra"
        tabIndex={-1}
        aria-hidden="true"
        className="pointer-events-none absolute left-0 top-0 origin-top-left border-0"
        style={{ width: 1280, height: 720, transform: `scale(${escala})` }}
      />
    </div>
  );
}

function ResultadoCode({ t, ms, inicio, lang }: { t: Demo["cenas"]["code"]; ms: number; inicio: number; lang: "pt" | "en" }) {
  const progresso = Math.min(1, Math.max(0, (ms - inicio - ROLAGEM_CODE.espera) / ROLAGEM_CODE.duracao));
  return (
    <div className="mt-4 grid gap-3 lg:grid-cols-[150px_1fr]">
      <ul className="hidden space-y-1 rounded-xl border border-line bg-ink/[0.03] p-2 text-[12px] lg:block">
        {t.arquivos.map((a, i) => (
          <li key={a} className={aparece(ms, inicio - 1800 + i * 300, "flex items-center gap-1.5 rounded-md px-1.5 py-1 font-mono text-muted")}>
            <FileCode2 size={13} className="text-sky" aria-hidden="true" /> {a}
          </li>
        ))}
      </ul>
      {/* Prévia do site que o Code montou */}
      <div className={aparece(ms, inicio, "relative overflow-hidden rounded-xl border border-line bg-white shadow-elev")}>
        <div className="flex items-center gap-1.5 border-b border-black/10 bg-[#f4f1ec] px-3 py-1.5">
          <span className="h-2 w-2 rounded-full bg-[#ff5f57]" />
          <span className="h-2 w-2 rounded-full bg-[#febc2e]" />
          <span className="h-2 w-2 rounded-full bg-[#28c840]" />
          <span className="ml-2 truncate rounded bg-white px-2 py-0.5 text-[10px] text-black/50">{t.endereco}</span>
        </div>
        <PreviaRolando lang={lang} progresso={progresso} />
        <span className="absolute bottom-1.5 right-1.5 rounded bg-black/45 px-1.5 py-0.5 text-[9px] font-medium text-white/85 backdrop-blur-sm">{t.ilustrativo}</span>
      </div>
      <p className={aparece(ms, inicio + 900, "text-[13px] text-muted lg:col-span-2")}>{t.pronto}</p>
    </div>
  );
}

/* --------------------------------------------------------------- janela */

/**
 * "A Aura em uso": uma janela do app que se usa sozinha, como um vídeo, em três cenas (conversa com anexo,
 * imagens com Nano Banana e site com o Aura Code). Tudo em HTML: fica nítido, leve, no idioma da página e no tema.
 * Só anda quando aparece na tela; com "reduzir movimento" no aparelho, mostra direto o fim de cada cena.
 */
export default function AuraEmUso({ t, fotos, lang = "pt" }: { t: Demo; fotos: string[] | null; lang?: string }) {
  const [cena, setCena] = useState<Cena>("chat");
  const [ms, setMs] = useState(0);
  const [tocando, setTocando] = useState(true);
  const [naTela, setNaTela] = useState(false);
  const [parado, setParado] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);
  const rolagem = useRef<HTMLDivElement>(null);

  const c = t.cenas[cena];
  const tempo = linhaDoTempo(c.pedido, c.passos.length, cena === "code" ? ROLAGEM_CODE.extra : 0);

  useEffect(() => {
    setParado(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    const el = caixa.current;
    if (!el) return;
    const obs = new IntersectionObserver(([e]) => setNaTela(e.isIntersecting), { threshold: 0.25 });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (!naTela || !tocando || parado) return;
    const id = setInterval(() => setMs((v) => v + 100), 100);
    return () => clearInterval(id);
  }, [naTela, tocando, parado]);

  // Fim da cena: passa para a próxima
  useEffect(() => {
    if (ms < tempo.total) return;
    setCena((atual) => CENAS[(CENAS.indexOf(atual) + 1) % CENAS.length]);
    setMs(0);
  }, [ms, tempo.total]);

  const agora = parado ? tempo.fim : ms;

  // Como num chat de verdade: a conversa desce sozinha conforme a resposta cresce (volta ao topo na troca de cena).
  useEffect(() => {
    const el = rolagem.current;
    if (!el) return;
    if (agora === 0) {
      el.scrollTop = 0;
      return;
    }
    const alvo = el.scrollHeight - el.clientHeight;
    if (alvo - el.scrollTop > 4) el.scrollTo({ top: alvo, behavior: "smooth" });
  }, [agora, cena]);
  const digitado = agora >= tempo.enviar ? "" : c.pedido.slice(0, Math.floor((agora / Math.max(1, tempo.digitar)) * c.pedido.length));
  const enviado = agora >= tempo.enviar;
  const estadoPasso = (i: number) => {
    const ini = tempo.passo0 + i * T.passo;
    return agora >= ini + T.passo ? "feito" : agora >= ini ? "agora" : "depois";
  };

  const escolher = (x: Cena) => {
    setCena(x);
    setMs(0);
  };

  const rail: { id: string; nome: string; Icone: typeof Home; cena?: Cena }[] = [
    { id: "inicio", nome: t.barra.inicio, Icone: Home, cena: "chat" },
    { id: "imagens", nome: t.barra.imagens, Icone: ImageIcon, cena: "imagem" },
    { id: "code", nome: t.barra.code, Icone: Code2, cena: "code" },
    { id: "studio", nome: t.barra.studio, Icone: Clapperboard },
    { id: "comparar", nome: t.barra.comparar, Icone: Columns3 },
    { id: "ias", nome: t.barra.ias, Icone: Layers },
  ];
  const historico = [t.cenas.chat.historico, t.cenas.imagem.historico, t.cenas.code.historico];
  const ativoHist = CENAS.indexOf(cena);

  let resultado: ReactNode = null;
  if (cena === "chat") resultado = <ResultadoChat t={t.cenas.chat} ms={agora} inicio={tempo.resultado} />;
  if (cena === "imagem") resultado = <ResultadoImagem t={t.cenas.imagem} itens={t.imagens.itens} selo={t.imagens.ilustrativa} fotos={fotos} ms={agora} inicio={tempo.resultado} />;
  if (cena === "code") resultado = <ResultadoCode t={t.cenas.code} ms={agora} inicio={tempo.resultado} lang={lang === "pt" ? "pt" : "en"} />;

  return (
    <section className="relative overflow-hidden px-4 py-20 sm:px-5 sm:py-28" aria-labelledby="em-uso-titulo">
      {/* A janela do app "levanta" conforme a pessoa rola (components/ui/container-scroll-animation.tsx) */}
      <ContainerScroll
        titleComponent={
          <>
      <div className="mx-auto max-w-3xl text-center">
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-sky">{t.rotulo}</p>
        <h2 id="em-uso-titulo" className="mt-3 text-3xl font-semibold tracking-tight sm:text-5xl">
          {t.titulo[0]} <span className="text-gradient">{t.titulo[1]}</span>
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-muted sm:text-lg">{t.sub}</p>
      </div>

      {/* Abas: escolher a cena */}
      <div className="mt-8 flex items-center justify-center gap-2">
        <div role="tablist" aria-label={t.rotulo} className="inline-flex rounded-full border border-line bg-ink/[0.03] p-1">
          {CENAS.map((x) => (
            <button
              key={x}
              type="button"
              role="tab"
              aria-selected={cena === x}
              onClick={() => escolher(x)}
              className="relative overflow-hidden rounded-full px-4 py-1.5 text-sm text-muted transition-colors aria-selected:bg-primary aria-selected:text-white"
            >
              {t.abas[x]}
              {cena === x && !parado && (
                <span className="absolute inset-x-3 bottom-0.5 h-0.5 overflow-hidden rounded-full bg-white/25" aria-hidden="true">
                  <span className="block h-full bg-white" style={{ width: `${Math.min(100, (ms / tempo.total) * 100)}%` }} />
                </span>
              )}
            </button>
          ))}
        </div>
        {!parado && (
          <button
            type="button"
            onClick={() => setTocando((v) => !v)}
            aria-label={tocando ? t.pausar : t.continuar}
            title={tocando ? t.pausar : t.continuar}
            className="grid h-9 w-9 place-items-center rounded-full border border-line text-muted hover:text-text"
          >
            {tocando ? <Pause size={15} /> : <Play size={15} />}
          </button>
        )}
      </div>

          </>
        }
      >
      <div ref={caixa} className="relative">
        {/* A janela do app (decorativa: o texto da cena também é lido pelos leitores de tela) */}
        <div className="relative overflow-hidden bg-surface">
          <div className="grid h-[640px] grid-cols-1 grid-rows-[minmax(0,1fr)] md:grid-cols-[64px_220px_1fr] lg:grid-cols-[68px_250px_1fr]">
            {/* Trilho de ícones */}
            <nav className="hidden flex-col items-center gap-1 border-r border-line bg-ink/[0.02] py-4 md:flex" aria-hidden="true">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/marca/aura-a-64.png" alt="" width={28} height={28} className="mb-3 h-7 w-7" />
              {rail.map(({ id, nome, Icone, cena: alvo }) => {
                const ativo = alvo === cena;
                return (
                  <span key={id} className="flex w-full flex-col items-center gap-1 py-1.5">
                    <span className={`grid h-9 w-9 place-items-center rounded-xl transition-colors ${ativo ? "bg-primary/15 text-primary" : "text-muted"}`}>
                      <Icone size={17} />
                    </span>
                    <span className={`w-full px-0.5 text-center text-[10px] leading-tight [hyphens:auto] [overflow-wrap:anywhere] ${ativo ? "text-text" : "text-muted"}`}>{nome}</span>
                  </span>
                );
              })}
              <span className="mt-auto grid h-8 w-8 place-items-center rounded-full bg-aura-gradient text-xs font-semibold text-white">A</span>
            </nav>

            {/* Lista de conversas */}
            <aside className="hidden min-h-0 flex-col border-r border-line md:flex" aria-hidden="true">
              <p className="px-4 pb-2 pt-4 text-sm font-semibold text-text">{t.lateral.titulo}</p>
              <span className="mx-3 flex items-center gap-2 rounded-lg px-2 py-2 text-[13px] text-text">
                <SquarePen size={15} /> {t.lateral.novo}
              </span>
              <p className="mt-3 flex items-center justify-between px-5 text-[11px] text-muted">
                {t.lateral.fixados} <Plus size={13} />
              </p>
              <ul className="mt-1 px-3">
                {t.lateral.fixos.map((f) => (
                  <li key={f} className="flex items-center gap-2 truncate rounded-lg px-2 py-1.5 text-[12.5px] text-muted">
                    <Pin size={12} className="shrink-0" /> <span className="truncate">{f}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 flex items-center justify-between px-5 text-[11px] text-muted">
                {t.lateral.historico} <Search size={13} />
              </p>
              <p className="mt-2 px-5 text-[10px] uppercase tracking-wider text-muted/70">{t.lateral.hoje}</p>
              <ul className="mt-1 min-h-0 flex-1 overflow-hidden px-3">
                {historico.map((h, i) => (
                  <li key={h} className={`truncate rounded-lg px-2 py-1.5 text-[12.5px] transition-colors ${i === ativoHist ? "bg-primary/10 font-medium text-text" : "text-muted"}`}>
                    {h}
                  </li>
                ))}
                <li className="px-2 pb-1 pt-3 text-[10px] uppercase tracking-wider text-muted/70">{t.lateral.semana}</li>
                {t.lateral.itens.map((h) => (
                  <li key={h} className="truncate rounded-lg px-2 py-1.5 text-[12.5px] text-muted">
                    {h}
                  </li>
                ))}
              </ul>
            </aside>

            {/* Conversa */}
            <div className="flex min-h-0 min-w-0 flex-col">
              <div className="flex items-center justify-end gap-3 px-5 py-3 text-[12px] text-muted" aria-hidden="true">
                <span className="inline-flex items-center gap-1.5">
                  <Share size={13} /> {t.compartilhar}
                </span>
                <MoreHorizontal size={16} />
              </div>
              <div ref={rolagem} className="min-h-0 flex-1 overflow-hidden px-4 pb-4 sm:px-8" aria-live="off">
                <div className="mx-auto max-w-2xl">
                  {/* Pedido da pessoa */}
                  <div className={aparece(agora, tempo.enviar, "ml-auto mt-2 flex max-w-[85%] flex-col items-end gap-1.5")}>
                    {cena === "chat" && (
                      <span className="inline-flex items-center gap-2 rounded-xl border border-line bg-ink/[0.03] px-2.5 py-1.5 text-[12px] text-text">
                        <span className="grid h-7 w-7 place-items-center rounded-lg bg-red-500/15 text-red-400">
                          <FileText size={14} />
                        </span>
                        <span className="text-left">
                          <span className="block font-medium">{t.cenas.chat.anexo}</span>
                          <span className="block text-[10px] text-muted">{t.cenas.chat.paginas}</span>
                        </span>
                      </span>
                    )}
                    <p className="rounded-2xl bg-ink/[0.06] px-4 py-2.5 text-[13.5px] leading-relaxed text-text">{c.pedido}</p>
                  </div>

                  {/* Resposta da Aura */}
                  <div className={aparece(agora, tempo.intro, "mt-5")}>
                    <p className="flex gap-2.5 text-[13.5px] leading-relaxed text-text">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src="/marca/aura-a-64.png" alt="" width={20} height={20} className={`mt-0.5 h-5 w-5 shrink-0 ${agora < tempo.fim ? "aura-pulso" : ""}`} />
                      <span>{c.intro}</span>
                    </p>
                    <ul className="ml-7 mt-3 space-y-2">
                      {c.passos.map((p, i) => (
                        <Passo key={p} texto={p} estado={estadoPasso(i)} />
                      ))}
                    </ul>
                    <div className="ml-7">{resultado}</div>
                    <p className={aparece(agora, tempo.fim - 300, "ml-7 mt-3 inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-2.5 py-1 text-[11px] text-text")}>
                      <span className="font-semibold text-primary">{t.raioX}</span> {c.raioX}
                    </p>
                  </div>
                </div>
              </div>

              {/* Caixa de mensagem */}
              <div className="px-4 pb-4 sm:px-8" aria-hidden="true">
                <div className="mx-auto flex max-w-2xl items-center gap-2 rounded-2xl border border-line bg-bg/60 px-3 py-2.5 shadow-sm">
                  <span className="grid h-8 w-8 place-items-center rounded-full border border-line text-muted">
                    {cena === "chat" ? <Paperclip size={14} /> : <Plus size={14} />}
                  </span>
                  <span className={`min-w-0 flex-1 truncate text-[13.5px] ${digitado ? "text-text" : "text-muted"}`}>
                    {digitado || t.caixa}
                    {digitado && <span className="ml-0.5 inline-block h-4 w-px translate-y-0.5 animate-pulse bg-text" />}
                  </span>
                  <Mic size={15} className="text-muted" />
                  <span className={`grid h-8 w-8 place-items-center rounded-full transition-colors ${digitado ? "bg-primary text-white" : "bg-ink/10 text-muted"}`}>
                    <ArrowUp size={15} />
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      </ContainerScroll>
    </section>
  );
}
