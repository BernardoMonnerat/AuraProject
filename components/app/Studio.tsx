"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle, Camera, Clapperboard, Coins, Crown, Download, Film, ImagePlus, Loader2, MessageCircle, RotateCcw, Smartphone, Sparkles, Volume2, VolumeX, Wand2, X, Zap,
} from "lucide-react";
import Button from "@/components/ui/Button";
import { useIdioma } from "@/components/app/Idioma";
import PlanosStudio from "@/components/studio/PlanosStudio";
import { STUDIO_TEXTO } from "@/lib/studio-texto";
import {
  creditosDoVideo, escolherModeloStudio, modeloStudio, ocasiao as acharOcasiao, LIMITE_IMAGEM_BYTES, LIMITE_PEDIDO, MODELOS_STUDIO, OCASIOES,
  type Formato, type ModeloStudioId, type OcasiaoId,
} from "@/lib/studio";

type Video = {
  id: string; modelo: string; pedido: string; duracao: number; formato: string; som: boolean; creditos: number;
  status: "fila" | "gerando" | "pronto" | "erro" | "demo"; video: string | null; erro: string | null; criado: string; comImagem: boolean;
};
type Estado = { logado: boolean; demo: boolean; saldo?: number; plano?: { id: string; nome: string } | null; videos?: Video[]; faltaBanco?: boolean };

const ICONE_OCASIAO: Record<OcasiaoId, React.ComponentType<{ size?: number; className?: string }>> = {
  auto: Sparkles, reels: Smartphone, produto: Camera, fala: MessageCircle, cinema: Film, rascunho: Zap,
};
const PROPORCAO: Record<string, string> = { "9:16": "aspect-[9/16]", "16:9": "aspect-video", "1:1": "aspect-square" };

/** Reduz a foto para no máximo 1280 px (JPEG), para caber no pedido e sair mais barato de enviar. */
async function reduzirFoto(f: File): Promise<string> {
  const url = URL.createObjectURL(f);
  try {
    const img = await new Promise<HTMLImageElement>((ok, falha) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = falha;
      i.src = url;
    });
    const k = Math.min(1, 1280 / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * k);
    c.height = Math.round(img.height * k);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.86);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Aura Studio no formato de editor: ocasiões à esquerda, prévia e pedido no meio,
 * ajustes à direita e a faixa de clipes embaixo. A ocasião escolhe a melhor IA.
 */
export default function Studio() {
  const lang = useIdioma();
  const T = STUDIO_TEXTO[lang];
  const t = T.app;
  const [estado, setEstado] = useState<Estado | null>(null);
  const [videos, setVideos] = useState<Video[]>([]);
  const [selecionado, setSelecionado] = useState<string | null>(null);
  const [ocId, setOcId] = useState<OcasiaoId>("auto");
  const [troca, setTroca] = useState<ModeloStudioId | null>(null);
  const [pedido, setPedido] = useState("");
  const [duracao, setDuracao] = useState(5);
  const [formato, setFormato] = useState<Formato>("9:16");
  const [som, setSom] = useState(true);
  const [melhorar, setMelhorar] = useState(true);
  const [foto, setFoto] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [verPlanos, setVerPlanos] = useState(false);
  const arquivo = useRef<HTMLInputElement>(null);
  const caixaPedido = useRef<HTMLTextAreaElement>(null);

  const carregar = useCallback(async () => {
    try {
      const j = (await (await fetch("/api/studio", { cache: "no-store" })).json()) as Estado;
      setEstado(j);
      if (j.videos) setVideos((atual) => [...atual.filter((v) => v.status === "demo"), ...j.videos!]);
    } catch {
      setEstado({ logado: false, demo: true });
    }
  }, []);
  useEffect(() => {
    carregar();
    const f = () => carregar();
    window.addEventListener("aura:studio", f);
    return () => window.removeEventListener("aura:studio", f);
  }, [carregar]);

  const oc = acharOcasiao(ocId)!;
  const modelo = modeloStudio(troca ?? (oc.modelo === "auto" ? escolherModeloStudio(pedido, !!foto) : oc.modelo))!;
  const dur = modelo.duracoes.includes(duracao) ? duracao : modelo.duracoes[0];
  const fmt = modelo.formatos.includes(formato) ? formato : modelo.formatos[0];
  const comSom = modelo.som && som;
  const custo = creditosDoVideo(modelo, dur, comSom);
  const saldo = estado?.saldo ?? 0;
  const logado = !!estado?.logado;
  const falta = logado && !estado?.demo && custo > saldo;
  const atual = videos.find((v) => v.id === selecionado) ?? null;

  function escolherOcasiao(id: OcasiaoId) {
    const o = acharOcasiao(id)!;
    setOcId(id);
    setTroca(null);
    setDuracao(o.duracao);
    setFormato(o.formato);
    setSom(o.som);
  }

  // Vídeos na fila: pergunta o andamento a cada 6 s.
  const pendentes = useMemo(() => videos.filter((v) => v.status === "fila" || v.status === "gerando").map((v) => v.id).join(","), [videos]);
  useEffect(() => {
    if (!pendentes) return;
    const id = setInterval(async () => {
      for (const vid of pendentes.split(",")) {
        try {
          const j = await (await fetch(`/api/studio/${vid}`, { cache: "no-store" })).json();
          if (j.video) setVideos((vs) => vs.map((v) => (v.id === vid ? j.video : v)));
          if (typeof j.saldo === "number") setEstado((e) => (e ? { ...e, saldo: j.saldo } : e));
        } catch {
          /* tenta de novo */
        }
      }
    }, 6000);
    return () => clearInterval(id);
  }, [pendentes]);

  async function escolherFoto(f: File | undefined) {
    if (!f) return;
    setErro(null);
    try {
      const d = await reduzirFoto(f);
      if (d.length > LIMITE_IMAGEM_BYTES * 1.37) return setErro(t.erros.imagem_grande);
      setFoto(d);
    } catch {
      setErro(t.fotoErro);
    }
  }

  async function gerar() {
    if (pedido.trim().length < 3 || enviando) return;
    setErro(null);
    setEnviando(true);
    try {
      const r = await fetch("/api/studio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pedido: pedido.trim(), modelo: troca ?? oc.modelo, duracao: dur, formato: fmt, som: comSom, imagem: foto, melhorar, lang }),
      });
      const j = await r.json().catch(() => ({}));
      if (j.video) {
        setVideos((vs) => [j.video, ...vs]);
        setSelecionado(j.video.id);
      }
      if (typeof j.saldo === "number") setEstado((e) => (e ? { ...e, saldo: j.saldo } : e));
      if (r.status === 402) setErro(t.semCreditos(j.precisa ?? custo, j.saldo ?? saldo));
      else if (!r.ok) setErro(t.erros[j.erro] ?? t.erros.generico);
    } catch {
      setErro(t.erros.generico);
    } finally {
      setEnviando(false);
    }
  }

  const chip = (ativo: boolean) => `rounded-lg border px-2.5 py-1.5 text-xs transition-colors disabled:opacity-40 ${ativo ? "border-primary bg-primary/15 text-text" : "border-line text-muted hover:text-text"}`;
  const rotulo = "text-[11px] font-medium uppercase tracking-wider text-muted";

  return (
    <div className="flex h-full flex-col overflow-y-auto bg-bg lg:overflow-hidden">
      {/* Barra do topo */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <span className="grid h-8 w-8 place-items-center rounded-xl bg-aura-gradient text-white"><Clapperboard size={16} /></span>
          <h1 className="font-semibold tracking-tight">{t.titulo}</h1>
          <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary">{T.selo}</span>
        </div>
        <div className="flex items-center gap-2">
          {logado && (
            <span className="inline-flex h-8 items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-xs">
              <Coins size={14} className="text-primary" />
              <strong className="tabular-nums">{t.saldo(saldo)}</strong>
              <span className="hidden text-muted sm:inline">· {estado?.plano?.nome ?? t.semPlano}</span>
            </span>
          )}
          <Button size="sm" variant="secondary" onClick={() => setVerPlanos(true)}>
            <Crown size={14} /> {t.planos}
          </Button>
        </div>
      </header>

      {estado?.demo && (
        <p className="flex shrink-0 items-center gap-2 border-b border-amber-500/20 bg-amber-500/10 px-4 py-1.5 text-xs">
          <AlertTriangle size={13} className="shrink-0 text-amber-500" />
          <strong>{t.demoTitulo}.</strong> <span className="text-muted">{t.demoTexto}</span>
        </p>
      )}

      <div className="grid min-h-0 flex-1 lg:grid-cols-[250px_minmax(0,1fr)_290px]">
        {/* Esquerda: ocasiões */}
        <aside className="border-b border-line p-3 lg:overflow-y-auto lg:border-b-0 lg:border-r" aria-label={t.ocasiao}>
          <p className={`${rotulo} px-1`}>{t.ocasiao}</p>
          <ul className="mt-2 grid grid-cols-2 gap-1.5 lg:grid-cols-1">
            {OCASIOES.map((o) => {
              const Icone = ICONE_OCASIAO[o.id];
              const ativo = o.id === ocId;
              const m = o.modelo === "auto" ? null : modeloStudio(o.modelo);
              return (
                <li key={o.id}>
                  <button
                    type="button"
                    aria-pressed={ativo}
                    onClick={() => escolherOcasiao(o.id)}
                    className={`flex w-full items-start gap-2.5 rounded-xl border p-2.5 text-left transition-colors ${ativo ? "border-primary/70 bg-primary/10" : "border-transparent hover:bg-ink/[0.04]"}`}
                  >
                    <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${ativo ? "bg-aura-gradient text-white" : "bg-ink/[0.06] text-muted"}`}><Icone size={15} /></span>
                    <span className="min-w-0">
                      <span className="block text-[13px] font-medium leading-tight">{o.nome[lang]}</span>
                      <span className="mt-0.5 block text-[11px] leading-snug text-muted">{o.desc[lang]}</span>
                      <span className="mt-1 hidden text-[10px] text-primary lg:block">{m ? m.nome : "Aura Auto"}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>

        {/* Meio: prévia e pedido */}
        <section className="flex min-h-0 flex-col" aria-label={t.previa}>
          <div className="relative grid min-h-[22rem] flex-1 place-items-center overflow-hidden bg-[#03060f] p-4">
            <div className="pointer-events-none absolute inset-0 opacity-40 [background-image:radial-gradient(rgba(148,163,184,.18)_1px,transparent_1px)] [background-size:18px_18px]" aria-hidden="true" />
            <div className={`relative max-h-full overflow-hidden rounded-xl border border-white/10 bg-black shadow-2xl ${PROPORCAO[atual?.formato ?? fmt] ?? "aspect-video"} ${(atual?.formato ?? fmt) === "16:9" ? "w-full max-w-3xl" : "h-full max-h-[34rem]"}`}>
              {atual?.status === "pronto" && atual.video ? (
                <video key={atual.id} src={atual.video} controls autoPlay playsInline className="h-full w-full object-contain" />
              ) : atual?.status === "erro" ? (
                <div className="grid h-full place-items-center px-6 text-center text-sm text-white/80">
                  <div><AlertTriangle size={22} className="mx-auto text-amber-400" /><p className="mt-2">{t.erroDevolvido}</p></div>
                </div>
              ) : atual ? (
                <div className="studio-espera grid h-full place-items-center px-6 text-center text-white">
                  <div>
                    {atual.status === "demo" ? <Sparkles size={24} className="mx-auto" /> : <Loader2 size={24} className="mx-auto animate-spin" />}
                    <p className="mt-3 text-sm font-medium">{t.status[atual.status]}</p>
                    <p className="mt-1 text-xs text-white/70">{atual.status === "demo" ? t.demoCard : t.esperaDica}</p>
                  </div>
                </div>
              ) : foto ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={foto} alt="" className="h-full w-full object-cover opacity-80" />
              ) : (
                <div className="grid h-full place-items-center bg-gradient-to-b from-[#0b1430] to-black px-6 text-center">
                  <div className="max-w-[16rem]">
                    <Clapperboard size={26} className="mx-auto text-white/40" />
                    <p className="mt-3 text-sm font-medium text-white/90">{t.previa}</p>
                    <p className="mt-1 text-xs leading-relaxed text-white/55">{t.previaDesc}</p>
                  </div>
                </div>
              )}
            </div>
            {atual && (
              <div className="absolute right-3 top-3 flex gap-1.5">
                {atual.status === "pronto" && atual.video && (
                  <a href={atual.video} download target="_blank" rel="noopener noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-white/10 px-2.5 text-xs text-white backdrop-blur hover:bg-white/20">
                    <Download size={13} /> {t.baixar}
                  </a>
                )}
                <button type="button" onClick={() => setSelecionado(null)} aria-label={t.fechar} className="grid h-8 w-8 place-items-center rounded-lg bg-white/10 text-white backdrop-blur hover:bg-white/20"><X size={14} /></button>
              </div>
            )}
          </div>

          {/* Caixa do pedido */}
          <div className="shrink-0 border-t border-line bg-surface/60 p-3">
            <div className="rounded-2xl border border-line bg-bg p-2.5 focus-within:border-primary/70">
              <textarea
                ref={caixaPedido}
                value={pedido}
                onChange={(e) => setPedido(e.target.value.slice(0, LIMITE_PEDIDO))}
                onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) gerar(); }}
                rows={3}
                aria-label={t.pedido}
                placeholder={oc.exemplo[lang]}
                className="w-full resize-none bg-transparent px-1 text-sm leading-relaxed outline-none placeholder:text-muted/50"
              />
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <input ref={arquivo} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => { escolherFoto(e.target.files?.[0]); e.target.value = ""; }} />
                {foto ? (
                  <span className="inline-flex items-center gap-1.5 rounded-lg border border-line py-0.5 pl-0.5 pr-1">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={foto} alt="" className="h-7 w-7 rounded-md object-cover" />
                    <button type="button" onClick={() => arquivo.current?.click()} className="text-[11px] text-primary hover:underline">{t.fotoTrocar}</button>
                    <button type="button" onClick={() => setFoto(null)} aria-label={t.fotoTirar} className="rounded p-0.5 text-muted hover:text-text"><X size={12} /></button>
                  </span>
                ) : (
                  <button type="button" onClick={() => arquivo.current?.click()} className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs transition-colors ${oc.pedeFoto ? "border-primary/60 text-text" : "border-line text-muted hover:text-text"}`}>
                    <ImagePlus size={14} /> {t.foto}
                  </button>
                )}
                <button type="button" onClick={() => { setPedido(oc.exemplo[lang]); caixaPedido.current?.focus(); }} className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs text-muted hover:bg-ink/5 hover:text-text">
                  <Wand2 size={13} /> {t.usarExemplo}
                </button>
                <span className="ml-auto inline-flex items-center gap-1 text-xs text-muted"><Coins size={13} className="text-primary" />{t.custo(custo)}</span>
                {estado && !logado ? (
                  <Button size="sm" href="/login?next=/app/studio">{t.criarConta}</Button>
                ) : (
                  <Button size="sm" onClick={falta ? () => setVerPlanos(true) : gerar} disabled={enviando || pedido.trim().length < 3}>
                    {enviando ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
                    {enviando ? t.gerando : falta ? t.comprar : t.gerar}
                  </Button>
                )}
              </div>
            </div>
            {oc.pedeFoto && !foto && <p className="mt-1.5 px-1 text-[11px] text-muted">{t.pedeFoto}</p>}
            {estado && !logado && <p className="mt-1.5 px-1 text-[11px] text-muted">{t.entrarDesc}</p>}
            {erro && <p className="mt-1.5 px-1 text-xs text-red-500" role="alert">{erro}</p>}
            {falta && !erro && <p className="mt-1.5 px-1 text-xs text-amber-600 dark:text-amber-300">{t.semCreditos(custo, saldo)}</p>}
          </div>
        </section>

        {/* Direita: ajustes */}
        <aside className="space-y-5 border-t border-line p-4 lg:overflow-y-auto lg:border-l lg:border-t-0" aria-label={t.ajustes}>
          <div>
            <p className={rotulo}>{t.iaEscolhida}</p>
            <div className="mt-2 rounded-2xl border border-primary/40 bg-primary/[0.06] p-3">
              <p className="flex items-center gap-1.5 font-semibold">
                {modelo.nome}
                {!troca && <span className="rounded-full bg-primary/15 px-1.5 py-px text-[10px] font-medium text-primary">{t.recomendada}</span>}
              </p>
              <p className="text-[11px] text-muted">{modelo.empresa} · {modelo.resolucao}</p>
              <p className={`${rotulo} mt-3`}>{t.porque}</p>
              <p className="mt-1 text-xs leading-relaxed text-muted">{troca ? modelo.desc[lang] : oc.porque[lang]}</p>
            </div>
          </div>

          <div>
            <p className={rotulo}>{t.trocarIa}</p>
            <ul className="mt-2 space-y-1">
              {MODELOS_STUDIO.map((m) => {
                const d = m.duracoes.includes(dur) ? dur : m.duracoes[0];
                const ativo = m.id === modelo.id;
                return (
                  <li key={m.id}>
                    <button
                      type="button"
                      aria-pressed={ativo}
                      onClick={() => setTroca(oc.modelo === m.id ? null : m.id)}
                      className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${ativo ? "bg-ink/[0.07] text-text" : "text-muted hover:bg-ink/[0.04] hover:text-text"}`}
                    >
                      <span>{m.nome}</span>
                      <span className="tabular-nums">{creditosDoVideo(m, d, m.som && som)} cr</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <div>
            <p className={rotulo}>{t.duracao}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {modelo.duracoes.map((d) => (
                <button key={d} type="button" aria-pressed={dur === d} onClick={() => setDuracao(d)} className={chip(dur === d)}>{d} s</button>
              ))}
            </div>
          </div>

          <div>
            <p className={rotulo}>{t.formato}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {modelo.formatos.map((f) => (
                <button key={f} type="button" aria-pressed={fmt === f} disabled={!!foto && modelo.id !== "veo"} onClick={() => setFormato(f)} className={chip(fmt === f)}>
                  {t.formatos[f]} <span className="text-muted">{f}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <button type="button" aria-pressed={comSom} disabled={!modelo.som} onClick={() => setSom((s) => !s)} className={`flex w-full items-start gap-2 rounded-xl border p-2.5 text-left text-xs disabled:opacity-50 ${comSom ? "border-primary/60 bg-primary/[0.07]" : "border-line"}`}>
              {comSom ? <Volume2 size={15} className="mt-px text-primary" /> : <VolumeX size={15} className="mt-px text-muted" />}
              <span><span className="block font-medium">{t.som}</span><span className="block text-[11px] text-muted">{modelo.som ? t.somDesc : t.semSom}</span></span>
            </button>
            <button type="button" aria-pressed={melhorar} onClick={() => setMelhorar((m) => !m)} className={`flex w-full items-start gap-2 rounded-xl border p-2.5 text-left text-xs ${melhorar ? "border-primary/60 bg-primary/[0.07]" : "border-line"}`}>
              <Wand2 size={15} className={`mt-px ${melhorar ? "text-primary" : "text-muted"}`} />
              <span><span className="block font-medium">{t.melhorar}</span><span className="block text-[11px] text-muted">{t.melhorarDesc}</span></span>
            </button>
          </div>

          <Link href={lang === "en" ? "/en/studio" : "/studio"} className="block text-xs text-primary hover:underline">{lang === "en" ? "How Studio works" : "Como o Studio funciona"}</Link>
        </aside>
      </div>

      {/* Faixa de clipes */}
      <section className="shrink-0 border-t border-line bg-surface/40 px-4 py-2.5" aria-label={t.clipes}>
        <div className="flex items-center justify-between">
          <p className={rotulo}>{t.clipes}</p>
          {videos.some((v) => v.status === "pronto") && <p className="hidden text-[11px] text-muted sm:block">{t.baixarAviso}</p>}
        </div>
        {videos.length === 0 ? (
          <p className="py-4 text-xs text-muted">{t.clipesVazio}</p>
        ) : (
          <ul className="mt-2 flex gap-2 overflow-x-auto pb-1">
            {videos.map((v) => {
              const ativo = v.id === selecionado;
              const m = modeloStudio(v.modelo);
              return (
                <li key={v.id} className="shrink-0">
                  <button
                    type="button"
                    onClick={() => setSelecionado(v.id)}
                    aria-pressed={ativo}
                    title={v.pedido}
                    className={`group relative block h-20 w-32 overflow-hidden rounded-lg border-2 bg-black text-left ${ativo ? "border-primary" : "border-transparent hover:border-white/30"}`}
                  >
                    {v.status === "pronto" && v.video ? (
                      <video src={v.video} preload="metadata" muted playsInline className="h-full w-full object-cover" />
                    ) : (
                      <span className={`grid h-full w-full place-items-center ${v.status === "erro" ? "bg-red-950/60" : "studio-espera"}`}>
                        {v.status === "erro" ? <AlertTriangle size={16} className="text-amber-400" /> : v.status === "demo" ? <Sparkles size={16} className="text-white" /> : <Loader2 size={16} className="animate-spin text-white" />}
                      </span>
                    )}
                    <span className="absolute inset-x-0 bottom-0 flex justify-between bg-gradient-to-t from-black/80 to-transparent px-1.5 pb-1 pt-3 text-[10px] text-white">
                      <span className="truncate">{m?.nome ?? v.modelo}</span>
                      <span>{v.duracao}s</span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setPedido(v.pedido); setTroca((m?.id as ModeloStudioId) ?? null); caixaPedido.current?.focus(); }}
                    className="mt-1 inline-flex items-center gap-1 text-[10px] text-muted hover:text-text"
                  >
                    <RotateCcw size={10} /> {t.refazer}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Planos do Studio em janela */}
      {verPlanos && (
        <div className="fixed inset-0 z-40 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={T.planos.titulo}>
          <button type="button" aria-label={t.fechar} onClick={() => setVerPlanos(false)} className="fade-in absolute inset-0 bg-[#020617]/75 backdrop-blur-sm" />
          <div className="fade-up relative max-h-[92dvh] w-full max-w-5xl overflow-y-auto rounded-t-3xl border border-line bg-bg p-5 shadow-elev sm:rounded-3xl sm:p-7">
            <div className="mb-4 flex items-start justify-between gap-4">
              <div>
                <h2 className="text-xl font-semibold tracking-tightest">{T.planos.titulo}</h2>
                <p className="mt-1 max-w-2xl text-sm text-muted">{T.planos.sub}</p>
              </div>
              <button type="button" onClick={() => setVerPlanos(false)} aria-label={t.fechar} className="rounded-lg p-1.5 text-muted hover:bg-ink/5 hover:text-text"><X size={18} /></button>
            </div>
            <PlanosStudio lang={lang} compacto atual={estado?.plano?.id ?? null} />
          </div>
        </div>
      )}
    </div>
  );
}
