"use client";

import BotaoVoz from "@/components/app/BotaoVoz";
import { juntarTexto } from "@/lib/use-voz";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle, Bell, BellOff, Camera, Captions, Clapperboard, Coins, Columns2, Crown, Dog, Download, Dumbbell, FastForward, Film, Gift, GraduationCap, Home, ImagePlus,
  Layers, Loader2, MessageCircle, Palette, Ratio, RotateCcw, Scissors, Shirt, Smartphone, Sparkles, Stethoscope, Sun, Trash2, UtensilsCrossed, Volume2, VolumeX, Wand2, X, Zap,
} from "lucide-react";
import Button from "@/components/ui/Button";
import { useIdioma } from "@/components/app/Idioma";
import { reduzirFoto } from "@/lib/foto-navegador";
import PlanosStudio from "@/components/studio/PlanosStudio";
import CompraStudio from "@/components/studio/CompraStudio";
import EditorCompleto from "@/components/studio/app/EditorCompleto";
import { JanelaAcao, JanelaIndique, JanelaMarcas, type AcaoClipe } from "@/components/studio/app/Janelas";
import { pendente, type Estado, type Item, type ProjetoP, type Video } from "@/components/studio/app/tipos";
import { RAMOS, type Ramo } from "@/lib/studio-modelos";
import { STUDIO_TEXTO } from "@/lib/studio-texto";
import {
  creditosDoVideo, escolherModeloStudio, modeloStudio, ocasiao as acharOcasiao, LIMITE_IMAGEM_BYTES, LIMITE_PEDIDO, MODELOS_STUDIO, OCASIOES, SALDO_BAIXO,
  type Formato, type ModeloStudioId, type OcasiaoId,
  duracaoProxima,
  logoDaIaStudio,
} from "@/lib/studio";

type Modo = "clipe" | "completo" | "comparar";
const ICONE_RAMO: Record<Ramo["icone"], React.ComponentType<{ size?: number; className?: string }>> = {
  utensils: UtensilsCrossed, shirt: Shirt, home: Home, stethoscope: Stethoscope, dumbbell: Dumbbell, scissors: Scissors, sun: Sun, paw: Dog, graduation: GraduationCap,
};
const ICONE_ACAO: Record<AcaoClipe, React.ComponentType<{ size?: number; className?: string }>> = { versao: Crown, continuar: FastForward, formato: Ratio, acabamento: Captions };

/** Aviso do navegador quando um vídeo fica pronto (só se a pessoa permitiu e não está olhando a aba). */
function avisarNavegador(titulo: string) {
  try {
    if (typeof Notification !== "undefined" && Notification.permission === "granted" && document.hidden) new Notification("Aura Studio", { body: titulo, icon: "/marca/aura-a-192.png" });
  } catch {
    /* navegador sem aviso */
  }
}

const ICONE_OCASIAO: Record<OcasiaoId, React.ComponentType<{ size?: number; className?: string }>> = {
  auto: Sparkles, reels: Smartphone, produto: Camera, fala: MessageCircle, cinema: Film, rascunho: Zap,
};
const PROPORCAO: Record<string, string> = { "9:16": "aspect-[9/16]", "16:9": "aspect-video", "1:1": "aspect-square" };


/**
 * Aura Studio no formato de editor: ocasiões (ou modelos por ramo) à esquerda, prévia e pedido no meio,
 * ajustes à direita e a faixa de clipes embaixo. Três modos: um clipe, vídeo completo em cenas e comparar duas IAs.
 */
export default function Studio() {
  const lang = useIdioma();
  const T = STUDIO_TEXTO[lang];
  const t = T.app;
  const [estado, setEstado] = useState<Estado | null>(null);
  const [videos, setVideos] = useState<Video[]>([]);
  const [projetos, setProjetos] = useState<ProjetoP[]>([]);
  const [selecionado, setSelecionado] = useState<string | null>(null);
  const [modo, setModo] = useState<Modo>("clipe");
  const [aba, setAba] = useState<"ocasioes" | "modelos">("ocasioes");
  const [ocId, setOcId] = useState<OcasiaoId>("auto");
  const [troca, setTroca] = useState<ModeloStudioId | null>(null);
  const [modeloB, setModeloB] = useState<ModeloStudioId>("hailuo");
  const [pedido, setPedido] = useState("");
  const [objetivo, setObjetivo] = useState("");
  const [duracao, setDuracao] = useState(5);
  const [formato, setFormato] = useState<Formato>("9:16");
  const [som, setSom] = useState(true);
  const [melhorar, setMelhorar] = useState(true);
  const [foto, setFoto] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [verPlanos, setVerPlanos] = useState(false);
  const [recarga, setRecarga] = useState(false);
  const [verMarcas, setVerMarcas] = useState(false);
  const [verIndique, setVerIndique] = useState(false);
  const [acao, setAcao] = useState<AcaoClipe | null>(null);
  const arquivo = useRef<HTMLInputElement>(null);
  const caixaPedido = useRef<HTMLTextAreaElement>(null);

  const carregar = useCallback(async () => {
    try {
      const j = (await (await fetch("/api/studio", { cache: "no-store" })).json()) as Estado;
      setEstado(j);
      if (j.videos) setVideos((atual) => [...atual.filter((v) => v.status === "demo"), ...j.videos!]);
      if (j.projetos) setProjetos((atual) => [...atual.filter((p) => p.status === "demo"), ...j.projetos!]);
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
  const outro = modeloStudio(modeloB === modelo.id ? (MODELOS_STUDIO.find((m) => m.id !== modelo.id)!.id) : modeloB)!;
  const dur = duracaoProxima(modelo.id, duracao);
  const fmt = modelo.formatos.includes(formato) ? formato : modelo.formatos[0];
  const comSom = modelo.som && som;
  const durB = duracaoProxima(outro.id, dur);
  const custo = creditosDoVideo(modelo, dur, comSom) + (modo === "comparar" ? creditosDoVideo(outro, durB, outro.som && som) : 0);
  const saldo = estado?.saldo ?? 0;
  const logado = !!estado?.logado;
  const real = logado && !estado?.demo;
  const falta = real && custo > saldo;
  const marcas = estado?.marcas ?? [];
  const limiteMarcas = estado?.limiteMarcas ?? 0;

  // Faixa: clipes soltos e vídeos completos, do mais novo para o mais antigo.
  const itens: Item[] = useMemo(
    () => [...videos.map((v) => ({ tipo: "clipe" as const, v })), ...projetos.map((p) => ({ tipo: "projeto" as const, p }))].sort((a, b) => (b.tipo === "clipe" ? b.v.criado : b.p.criado).localeCompare(a.tipo === "clipe" ? a.v.criado : a.p.criado)),
    [videos, projetos],
  );
  const atualClipe = videos.find((v) => v.id === selecionado) ?? null;
  const atualProjeto = projetos.find((p) => p.id === selecionado) ?? null;
  const parComparar = atualClipe?.grupo ? videos.filter((v) => v.grupo === atualClipe.grupo) : [];

  function escolherOcasiao(id: OcasiaoId) {
    const o = acharOcasiao(id)!;
    setOcId(id);
    setTroca(null);
    setDuracao(o.duracao);
    setFormato(o.formato);
    setSom(o.som);
  }
  function usarModeloPronto(r: Ramo, i: number) {
    const m = r.modelos[i];
    if (m.tipo === "completo") {
      setModo("completo");
      setObjetivo(m.texto[lang]);
    } else {
      if (modo === "completo") setModo("clipe");
      escolherOcasiao(m.ocasiao ?? "auto");
      setPedido(m.texto[lang]);
      caixaPedido.current?.focus();
    }
  }

  // Andamento: clipes a cada 6 s, vídeos completos a cada 8 s.
  const pendClipes = useMemo(() => videos.filter((v) => pendente(v.status) && !v.id.startsWith("demo")).map((v) => v.id).join(","), [videos]);
  const pendProjetos = useMemo(() => projetos.filter((p) => pendente(p.status) && !p.id.startsWith("demo")).map((p) => p.id).join(","), [projetos]);
  useEffect(() => {
    if (!pendClipes) return;
    const id = setInterval(async () => {
      for (const vid of pendClipes.split(",")) {
        try {
          const j = await (await fetch(`/api/studio/${vid}`, { cache: "no-store" })).json();
          if (j.video) {
            if (j.video.status === "pronto") avisarNavegador(j.video.pedido);
            setVideos((vs) => vs.map((v) => (v.id === vid ? j.video : v)));
          }
          if (typeof j.saldo === "number") setEstado((e) => (e ? { ...e, saldo: j.saldo } : e));
        } catch {
          /* tenta de novo */
        }
      }
    }, 6000);
    return () => clearInterval(id);
  }, [pendClipes]);
  useEffect(() => {
    if (!pendProjetos) return;
    const id = setInterval(async () => {
      for (const pid of pendProjetos.split(",")) {
        try {
          const j = await (await fetch(`/api/studio/projeto/${pid}`, { cache: "no-store" })).json();
          if (j.projeto) {
            if (j.projeto.status === "pronto") avisarNavegador(j.projeto.titulo);
            setProjetos((ps) => ps.map((p) => (p.id === pid ? j.projeto : p)));
          }
          if (typeof j.saldo === "number") setEstado((e) => (e ? { ...e, saldo: j.saldo } : e));
        } catch {
          /* tenta de novo */
        }
      }
    }, 8000);
    return () => clearInterval(id);
  }, [pendProjetos]);

  async function trocarAviso() {
    const novo = !estado?.perfil?.avisar;
    if (novo && typeof Notification !== "undefined" && Notification.permission === "default") await Notification.requestPermission().catch(() => {});
    setEstado((e) => (e?.perfil ? { ...e, perfil: { ...e.perfil, avisar: novo } } : e));
    await fetch("/api/studio/perfil", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ avisar: novo }) }).catch(() => {});
  }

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

  function recebeu(j: { video?: Video; videos?: Video[]; projeto?: unknown; saldo?: number }) {
    const novos = j.videos ?? (j.video ? [j.video] : []);
    if (novos.length) {
      setVideos((vs) => [...novos, ...vs.filter((v) => !novos.some((n) => n.id === v.id))]);
      setSelecionado(novos[0].id);
    }
    if (j.projeto) {
      const p = j.projeto as ProjetoP;
      setProjetos((ps) => [p, ...ps]);
      setSelecionado(p.id);
    }
    if (typeof j.saldo === "number") setEstado((e) => (e ? { ...e, saldo: j.saldo } : e));
  }

  async function gerar() {
    if (pedido.trim().length < 3 || enviando) return;
    setErro(null);
    setEnviando(true);
    try {
      const comparar = modo === "comparar";
      const r = await fetch("/api/studio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          acao: comparar ? "comparar" : "gerar", pedido: pedido.trim(), modelo: troca ?? oc.modelo, modelos: comparar ? [modelo.id, outro.id] : undefined,
          duracao: dur, formato: fmt, som: comSom, imagem: foto, melhorar, lang,
        }),
      });
      const j = await r.json().catch(() => ({}));
      recebeu(j);
      if (r.status === 402) setErro(t.semCreditos(j.precisa ?? custo, j.saldo ?? saldo));
      else if (!r.ok) setErro(t.erros[j.erro] ?? t.erros.generico);
    } catch {
      setErro(t.erros.generico);
    } finally {
      setEnviando(false);
    }
  }

  /** Apaga um vídeo pronto (ou que deu erro) da galeria; libera o espaço dele no editor. Os créditos não voltam. */
  async function apagarVideo(v: Video) {
    if (!window.confirm(t.apagarConfirma)) return;
    setErro(null);
    try {
      const r = await fetch(`/api/studio/${v.id}`, { method: "DELETE" });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return setErro(t.erros[j.erro] ?? t.erros.generico);
      setVideos((vs) => vs.filter((x) => x.id !== v.id));
      setSelecionado((s) => (s === v.id ? null : s));
      if (typeof j.saldo === "number") setEstado((e) => (e ? { ...e, saldo: j.saldo } : e));
    } catch {
      setErro(t.erros.generico);
    }
  }

  async function outroFormatoProjeto(p: ProjetoP, f: Formato) {
    const r = await fetch("/api/studio", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ acao: "formato", origem: p.id, origemTipo: "projeto", formato: f, lang }) });
    const j = await r.json().catch(() => ({}));
    recebeu(j);
    if (r.status === 402) setRecarga(true);
    else if (!r.ok) setErro(t.erros[j.erro] ?? t.erros.generico);
  }

  const chip = (ativo: boolean) => `rounded-lg border px-2.5 py-1.5 text-xs transition-colors disabled:opacity-40 ${ativo ? "border-primary bg-primary/15 text-text" : "border-line text-muted hover:text-text"}`;
  const rotulo = "text-[11px] font-medium uppercase tracking-wider text-muted";
  const botaoTopo = "inline-flex h-8 items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-xs text-muted transition-colors hover:text-text";
  const formatoPrevia = atualProjeto?.formato ?? atualClipe?.formato ?? fmt;

  function telaDoVideo(v: Video | null, p: ProjetoP | null, extra = "") {
    const status = p?.status ?? v?.status;
    const url = p?.video ?? v?.video;
    return (
      <div className={`relative max-h-full overflow-hidden rounded-xl border border-white/10 bg-black shadow-2xl ${PROPORCAO[formatoPrevia] ?? "aspect-video"} ${formatoPrevia === "16:9" ? "w-full max-w-3xl" : "h-full max-h-[34rem]"} ${extra}`}>
        {status === "pronto" && url ? (
          <video key={url} src={url} controls autoPlay={!extra} playsInline className="h-full w-full object-contain" />
        ) : status === "erro" ? (
          <div className="grid h-full place-items-center px-6 text-center text-sm text-white/80">
            <div><AlertTriangle size={22} className="mx-auto text-amber-400" /><p className="mt-2">{t.erroDevolvido}</p></div>
          </div>
        ) : v || p ? (
          <div className="studio-espera grid h-full place-items-center px-6 text-center text-white">
            <div>
              {status === "demo" ? <Sparkles size={24} className="mx-auto" /> : <Loader2 size={24} className="mx-auto animate-spin" />}
              <p className="mt-3 text-sm font-medium">{p && status !== "demo" ? (t.etapas[p.etapa] ?? t.status.gerando) : t.status[status ?? "fila"]}</p>
              <p className="mt-1 text-xs text-white/80">{status === "demo" ? t.demoCard : t.esperaDica}</p>
              {v && extra && <p className="mt-2 text-[11px] text-white/75">{modeloStudio(v.modelo)?.nome}</p>}
            </div>
          </div>
        ) : foto ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={foto} alt="" className="h-full w-full object-cover opacity-80" />
        ) : (
          <div className="grid h-full place-items-center bg-gradient-to-b from-[#0f2c22] to-black px-6 text-center">
            <div className="max-w-[16rem]">
              <Clapperboard size={26} className="mx-auto text-white/75" />
              <p className="mt-3 text-sm font-medium text-white/90">{t.previa}</p>
              <p className="mt-1 text-xs leading-relaxed text-white/75">{t.previaDesc}</p>
            </div>
          </div>
        )}
        {v && extra && v.status === "pronto" && <span className="absolute left-2 top-2 rounded-md bg-black/60 px-1.5 py-0.5 text-[10px] text-white">{modeloStudio(v.modelo)?.nome}</span>}
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col overflow-y-auto bg-bg lg:overflow-hidden">
      {/* Barra do topo */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <span className="grid h-8 w-8 place-items-center rounded-xl bg-aura-gradient text-white"><Clapperboard size={16} /></span>
          <h1 className="font-semibold tracking-tight">{t.titulo}</h1>
          <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary">{T.selo}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {real && estado?.perfil && (
            <button type="button" onClick={trocarAviso} aria-pressed={estado.perfil.avisar} title={t.avisarDesc} className={botaoTopo}>
              {estado.perfil.avisar ? <Bell size={13} className="text-primary" /> : <BellOff size={13} />} <span className="hidden md:inline">{t.avisar}</span>
            </button>
          )}
          {real && (
            <button type="button" onClick={() => setVerMarcas(true)} className={botaoTopo}><Palette size={13} /> <span className="hidden md:inline">{t.marcas}</span></button>
          )}
          {real && estado?.perfil?.codigo && (
            <button type="button" onClick={() => setVerIndique(true)} className={botaoTopo}><Gift size={13} className="text-primary" /> <span className="hidden md:inline">{t.indique}</span></button>
          )}
          {logado && (
            <span className="inline-flex h-8 items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-xs">
              <Coins size={14} className="text-primary" />
              <strong className="tabular-nums">{t.saldo(saldo)}</strong>
              <span className="hidden text-muted sm:inline">· {estado?.plano?.nome ?? t.semPlano}</span>
            </span>
          )}
          <Button size="sm" variant="secondary" href="/app/studio/editor">
            <Scissors size={14} /> {lang === "en" ? "Editor" : "Editor"}
          </Button>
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
      {real && saldo < SALDO_BAIXO && (
        <p className="flex shrink-0 flex-wrap items-center gap-2 border-b border-primary/20 bg-primary/[0.07] px-4 py-1.5 text-xs">
          <Coins size={13} className="shrink-0 text-primary" />
          <span>{t.saldoBaixo}</span>
          <button type="button" onClick={() => setRecarga(true)} className="font-medium text-primary hover:underline">{t.recarregar}</button>
          {estado?.gratis && <span className="basis-full text-muted sm:basis-auto">· {t.marcaAuraTeste}</span>}
        </p>
      )}

      {/* Modos */}
      <nav className="flex shrink-0 gap-1 overflow-x-auto border-b border-line px-3 py-2" aria-label={t.ajustes}>
        {(["clipe", "completo", "comparar"] as Modo[]).map((m) => {
          const Icone = m === "clipe" ? Film : m === "completo" ? Layers : Columns2;
          return (
            <button key={m} type="button" aria-pressed={modo === m} onClick={() => setModo(m)} title={t.modosDesc[m]} className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm transition-colors ${modo === m ? "bg-primary/15 font-medium text-text" : "text-muted hover:bg-ink/[0.04] hover:text-text"}`}>
              <Icone size={15} className={modo === m ? "text-primary" : ""} /> {t.modos[m]}
            </button>
          );
        })}
        {/* Imagens ficam numa tela própria (/app/imagens), com o Nano Banana: atalho aqui para ninguém procurar. */}
        <Link href="/app/imagens" title={lang === "en" ? "Create and edit images with Nano Banana" : "Criar e editar imagens com o Nano Banana"} className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm text-muted transition-colors hover:bg-ink/[0.04] hover:text-text">
          <ImagePlus size={15} /> {lang === "en" ? "Images" : "Imagens"} <span className="rounded-full bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary">Nano Banana</span>
        </Link>
        <span className="ml-2 hidden self-center text-xs text-muted md:inline">{t.modosDesc[modo]}</span>
      </nav>

      <div className={`grid flex-none lg:min-h-0 lg:flex-1 ${modo === "completo" ? "lg:grid-cols-[250px_minmax(0,1fr)]" : "lg:grid-cols-[250px_minmax(0,1fr)_290px]"}`}>
        {/* Esquerda: ocasiões ou modelos por ramo */}
        <aside className="border-b border-line p-3 lg:overflow-y-auto lg:border-b-0 lg:border-r" aria-label={t.ocasiao}>
          <div className="flex gap-1 rounded-lg bg-ink/[0.04] p-0.5">
            {(["ocasioes", "modelos"] as const).map((a) => (
              <button key={a} type="button" aria-pressed={aba === a} onClick={() => setAba(a)} className={`flex-1 rounded-md px-2 py-1 text-[11px] font-medium ${aba === a ? "bg-bg text-text shadow-sm" : "text-muted"}`}>{t.abas[a]}</button>
            ))}
          </div>
          {aba === "ocasioes" ? (
            <ul className="mt-2 grid grid-cols-2 gap-1.5 lg:grid-cols-1">
              {OCASIOES.map((o) => {
                const Icone = ICONE_OCASIAO[o.id];
                const ativo = o.id === ocId && modo !== "completo";
                const m = o.modelo === "auto" ? null : modeloStudio(o.modelo);
                return (
                  <li key={o.id}>
                    <button
                      type="button"
                      aria-pressed={ativo}
                      onClick={() => { escolherOcasiao(o.id); if (modo === "completo") setModo("clipe"); }}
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
          ) : (
            <ul className="mt-2 space-y-2.5">
              {RAMOS.map((r) => {
                const Icone = ICONE_RAMO[r.icone];
                return (
                  <li key={r.id}>
                    <p className="flex items-center gap-1.5 px-1 text-[12px] font-medium"><Icone size={13} className="text-primary" /> {r.nome[lang]}</p>
                    <div className="mt-1 space-y-1">
                      {r.modelos.map((m, i) => (
                        <button key={m.id} type="button" onClick={() => usarModeloPronto(r, i)} title={m.texto[lang]} className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-[11px] text-muted hover:bg-ink/[0.05] hover:text-text">
                          {m.tipo === "completo" ? <Layers size={12} className="shrink-0" /> : <Film size={12} className="shrink-0" />}
                          <span className="truncate">{m.titulo[lang]}</span>
                        </button>
                      ))}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>

        {/* Meio */}
        <section className="flex flex-col lg:min-h-0" aria-label={t.previa}>
          {modo === "completo" && !atualProjeto ? (
            <div className="lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
              <EditorCompleto
                lang={lang} objetivo={objetivo} setObjetivo={setObjetivo} foto={foto} onFoto={() => arquivo.current?.click()} tirarFoto={() => setFoto(null)}
                formato={formato} setFormato={setFormato} marcas={marcas} limiteMarcas={limiteMarcas} saldo={saldo} logado={logado} demo={!!estado?.demo}
                onCriado={(p, s) => recebeu({ projeto: p, saldo: s })} onSemCreditos={() => setRecarga(true)} onMarcas={() => setVerMarcas(true)}
              />
              {estado?.gratis && real && <p className="px-4 pb-4 text-[11px] text-muted">{t.marcaAuraTeste}</p>}
            </div>
          ) : (
            <>
              <div className="relative grid h-[min(56dvh,30rem)] min-h-[16rem] place-items-center overflow-hidden bg-[#040e0a] p-3 sm:p-4 lg:h-auto lg:min-h-[22rem] lg:flex-1">
                <div className="pointer-events-none absolute inset-0 opacity-40 [background-image:radial-gradient(rgba(148,163,184,.18)_1px,transparent_1px)] [background-size:18px_18px]" aria-hidden="true" />
                {parComparar.length === 2 ? (
                  <div className={`relative grid h-full w-full gap-3 ${formatoPrevia === "16:9" ? "grid-rows-2" : "grid-cols-2"} place-items-center`}>
                    {parComparar.map((v) => <div key={v.id} className="grid h-full w-full place-items-center">{telaDoVideo(v, null, "w-full")}</div>)}
                  </div>
                ) : modo === "comparar" && !atualClipe && !atualProjeto ? (
                  <div className="relative grid h-full w-full grid-cols-2 place-items-center gap-3">
                    {[modelo, outro].map((m, i) => (
                      <div key={m.id + i} className="grid h-full w-full place-items-center rounded-xl border border-dashed border-white/15 text-center text-white/80">
                        <div><Columns2 size={22} className="mx-auto text-white/75" /><p className="mt-2 text-sm font-medium">{i ? t.ladoB : t.ladoA}</p><p className="text-xs text-white/75">{m.nome}</p></div>
                      </div>
                    ))}
                  </div>
                ) : (
                  telaDoVideo(atualClipe, atualProjeto)
                )}
                {(atualClipe || atualProjeto) && (
                  <div className="absolute right-3 top-3 flex gap-1.5">
                    {(atualProjeto?.video ?? atualClipe?.video) && (
                      <a href={(atualProjeto?.video ?? atualClipe?.video)!} download target="_blank" rel="noopener noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-white/10 px-2.5 text-xs text-white backdrop-blur hover:bg-white/20">
                        <Download size={13} /> {t.baixar}
                      </a>
                    )}
                    {real && atualClipe && (atualClipe.status === "pronto" || atualClipe.status === "erro") && (
                      <button type="button" onClick={() => apagarVideo(atualClipe)} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-white/10 px-2.5 text-xs text-white backdrop-blur hover:bg-red-500/70">
                        <Trash2 size={13} /> {t.apagar}
                      </button>
                    )}
                    <button type="button" onClick={() => setSelecionado(null)} aria-label={t.fechar} className="grid h-8 w-8 place-items-center rounded-lg bg-white/10 text-white backdrop-blur hover:bg-white/20"><X size={14} /></button>
                  </div>
                )}
                {atualProjeto && atualProjeto.avisos.length > 0 && (
                  <div className="absolute bottom-3 left-3 right-3 space-y-1">
                    {atualProjeto.avisos.map((a) => <p key={a} className="rounded-lg bg-black/70 px-2.5 py-1 text-[11px] text-amber-200">{t.avisosProjeto[a] ?? a}</p>)}
                  </div>
                )}
              </div>

              {/* Ações sobre o vídeo escolhido */}
              {atualClipe?.status === "pronto" && atualClipe.tipo === "clipe" && real && (
                <div className="flex shrink-0 flex-wrap gap-1.5 border-t border-line px-3 py-2">
                  <Link href={`/app/studio/editor?video=${atualClipe.id}`} className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-2.5 py-1.5 text-xs font-medium text-white hover:opacity-90">
                    <Scissors size={13} /> {lang === "en" ? "Edit" : "Editar"}
                  </Link>
                  {(["versao", "continuar", "formato", "acabamento"] as AcaoClipe[]).map((a) => {
                    const Icone = ICONE_ACAO[a];
                    return (
                      <button key={a} type="button" onClick={() => setAcao(a)} title={t.acoesDesc[a]} className="inline-flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-xs text-muted hover:border-primary/50 hover:text-text">
                        <Icone size={13} className="text-primary" /> {t.acoes[a]}
                      </button>
                    );
                  })}
                </div>
              )}
              {atualProjeto?.status === "pronto" && real && (
                <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-t border-line px-3 py-2">
                  <Link href={`/app/studio/editor?projeto=${atualProjeto.id}`} className="mr-2 inline-flex items-center gap-1.5 rounded-lg bg-primary px-2.5 py-1.5 text-xs font-medium text-white hover:opacity-90">
                    <Scissors size={13} /> {lang === "en" ? "Edit" : "Editar"}
                  </Link>
                  <span className="text-xs text-muted">{t.acoes.formato}:</span>
                  {(["9:16", "16:9", "1:1"] as Formato[]).filter((f) => f !== atualProjeto.formato).map((f) => (
                    <button key={f} type="button" onClick={() => outroFormatoProjeto(atualProjeto, f)} className="inline-flex items-center gap-1 rounded-lg border border-line px-2.5 py-1.5 text-xs text-muted hover:text-text">
                      <Ratio size={12} /> {t.formatos[f]} · {Math.ceil(atualProjeto.duracao + 3)} cr
                    </button>
                  ))}
                  <button type="button" onClick={() => { setSelecionado(null); setModo("completo"); }} className="ml-auto text-xs text-primary hover:underline">{t.modos.completo} +</button>
                </div>
              )}

              {/* Caixa do pedido */}
              {modo !== "completo" && (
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
                      className="w-full resize-none bg-transparent px-1 text-sm leading-relaxed outline-none placeholder:text-muted/90"
                    />
                    <div className="mt-1.5 flex flex-wrap items-center gap-2">
                      <BotaoVoz onTexto={(x) => setPedido((v) => juntarTexto(v, x).slice(0, LIMITE_PEDIDO))} className="px-1.5 py-1 text-xs" tamanho={14} rotulo />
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
                        <Button size="sm" onClick={falta ? () => setRecarga(true) : gerar} disabled={enviando || pedido.trim().length < 3}>
                          {enviando ? <Loader2 size={15} className="animate-spin" /> : modo === "comparar" ? <Columns2 size={15} /> : <Sparkles size={15} />}
                          {enviando ? t.gerando : falta ? t.comprar : modo === "comparar" ? t.modos.comparar : t.gerar}
                        </Button>
                      )}
                    </div>
                  </div>
                  {oc.pedeFoto && !foto && <p className="mt-1.5 px-1 text-[11px] text-muted">{t.pedeFoto}</p>}
                  {estado && !logado && <p className="mt-1.5 px-1 text-[11px] text-muted">{t.entrarDesc}</p>}
                  {erro && <p className="mt-1.5 px-1 text-xs text-red-500" role="alert">{erro}</p>}
                  {falta && !erro && <p className="mt-1.5 px-1 text-xs text-amber-600 dark:text-amber-300">{t.semCreditos(custo, saldo)}</p>}
                  {estado?.gratis && real && <p className="mt-1.5 px-1 text-[11px] text-muted">{t.marcaAuraTeste}</p>}
                </div>
              )}
            </>
          )}
          <input ref={arquivo} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => { escolherFoto(e.target.files?.[0]); e.target.value = ""; }} />
        </section>

        {/* Direita: ajustes (clipe e comparar) */}
        {modo !== "completo" && (
          <aside className="space-y-5 border-t border-line p-4 lg:overflow-y-auto lg:border-l lg:border-t-0" aria-label={t.ajustes}>
            <div>
              <p className={rotulo}>{modo === "comparar" ? t.ladoA : t.iaEscolhida}</p>
              <div className="mt-2 rounded-2xl border border-primary/40 bg-primary/[0.06] p-3">
                <p className="flex items-center gap-1.5 font-semibold">
                  {/* eslint-disable-next-line @next/next/no-img-element */}<img src={logoDaIaStudio(modelo.id)} alt="" width={18} height={18} className="shrink-0" />
                  {modelo.nome}
                  {!troca && <span className="rounded-full bg-primary/15 px-1.5 py-px text-[10px] font-medium text-primary">{t.recomendada}</span>}
                </p>
                <p className="text-[11px] text-muted">{modelo.empresa} · {modelo.resolucao}</p>
                <p className={`${rotulo} mt-3`}>{t.porque}</p>
                <p className="mt-1 text-xs leading-relaxed text-muted">{troca ? modelo.desc[lang] : oc.porque[lang]}</p>
              </div>
            </div>

            {modo === "comparar" && (
              <div>
                <p className={rotulo}>{t.compararCom}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {MODELOS_STUDIO.filter((m) => m.id !== modelo.id).map((m) => (
                    <button key={m.id} type="button" aria-pressed={outro.id === m.id} onClick={() => setModeloB(m.id)} className={chip(outro.id === m.id)}>{m.nome}</button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <p className={rotulo}>{t.trocarIa}</p>
              <ul className="mt-2 space-y-1">
                {MODELOS_STUDIO.map((m) => {
                  const d = duracaoProxima(m.id, dur);
                  const ativo = m.id === modelo.id;
                  return (
                    <li key={m.id}>
                      <button
                        type="button"
                        aria-pressed={ativo}
                        onClick={() => setTroca(oc.modelo === m.id ? null : m.id)}
                        className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${ativo ? "bg-ink/[0.07] text-text" : "text-muted hover:bg-ink/[0.04] hover:text-text"}`}
                      >
                        <span className="flex items-center gap-2">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={logoDaIaStudio(m.id)} alt="" width={14} height={14} className="shrink-0" />{m.nome}</span>
                        <span className="tabular-nums">{creditosDoVideo(m, d, m.som && som)} cr</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div>
              <p className={rotulo}>{t.duracao}</p>
              {modelo.duracoes.length > 6 ? (
                // IA que aceita qualquer duração numa faixa (Seedance até 30 s, Kling até 15 s): régua em vez de botões.
                <div className="mt-2">
                  <div className="flex items-baseline justify-between">
                    <span className="text-2xl font-semibold tabular-nums">{dur} s</span>
                    <span className="text-[11px] text-muted">{modelo.duracoes[0]}–{modelo.duracoes[modelo.duracoes.length - 1]} s</span>
                  </div>
                  <input
                    type="range"
                    min={modelo.duracoes[0]}
                    max={modelo.duracoes[modelo.duracoes.length - 1]}
                    step={1}
                    value={dur}
                    onChange={(e) => setDuracao(Number(e.target.value))}
                    aria-label={t.duracao}
                    className="mt-1 w-full accent-[rgb(var(--primary))]"
                  />
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {[5, 10, 15, 30].filter((d) => modelo.duracoes.includes(d)).map((d) => (
                      <button key={d} type="button" aria-pressed={dur === d} onClick={() => setDuracao(d)} className={chip(dur === d)}>{d} s</button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {modelo.duracoes.map((d) => (
                    <button key={d} type="button" aria-pressed={dur === d} onClick={() => setDuracao(d)} className={chip(dur === d)}>{d} s</button>
                  ))}
                </div>
              )}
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
        )}
      </div>

      {/* Faixa de clipes e vídeos completos */}
      <section className="shrink-0 border-t border-line bg-surface/40 px-4 py-2.5" aria-label={t.clipes}>
        <div className="flex items-center justify-between">
          <p className={rotulo}>{t.clipes}</p>
          {itens.length > 0 && <p className="hidden text-[11px] text-muted sm:block">{t.baixarAviso}</p>}
        </div>
        {itens.length === 0 ? (
          <p className="py-4 text-xs text-muted">{t.clipesVazio}</p>
        ) : (
          <ul className="mt-2 flex gap-2 overflow-x-auto pb-1">
            {itens.map((it) => {
              const id = it.tipo === "clipe" ? it.v.id : it.p.id;
              const status = it.tipo === "clipe" ? it.v.status : it.p.status;
              const url = it.tipo === "clipe" ? it.v.video : it.p.video;
              const ativo = id === selecionado;
              const nome = it.tipo === "clipe" ? (it.v.tipo === "reformatar" ? `${t.acoes.formato} ${it.v.formato}` : (modeloStudio(it.v.modelo)?.nome ?? it.v.modelo)) : t.completo;
              const segs = it.tipo === "clipe" ? it.v.duracao : it.p.duracao;
              return (
                <li key={id} className="shrink-0">
                  <button
                    type="button"
                    onClick={() => setSelecionado(id)}
                    aria-pressed={ativo}
                    title={it.tipo === "clipe" ? it.v.pedido : it.p.titulo}
                    className={`group relative block h-20 w-32 overflow-hidden rounded-lg border-2 bg-black text-left ${ativo ? "border-primary" : "border-transparent hover:border-white/30"}`}
                  >
                    {status === "pronto" && url ? (
                      <video src={url} preload="metadata" muted playsInline className="h-full w-full object-cover" />
                    ) : (
                      <span className={`grid h-full w-full place-items-center ${status === "erro" ? "bg-red-950/60" : "studio-espera"}`}>
                        {status === "erro" ? <AlertTriangle size={16} className="text-amber-400" /> : status === "demo" ? <Sparkles size={16} className="text-white" /> : <Loader2 size={16} className="animate-spin text-white" />}
                      </span>
                    )}
                    {it.tipo === "projeto" && <span className="absolute left-1 top-1 inline-flex items-center gap-0.5 rounded bg-primary px-1 py-px text-[9px] font-medium text-white"><Layers size={9} /> {it.p.cenas}</span>}
                    {it.tipo === "clipe" && it.v.grupo && <span className="absolute left-1 top-1 rounded bg-black/70 px-1 py-px text-[9px] text-white"><Columns2 size={9} /></span>}
                    <span className="absolute inset-x-0 bottom-0 flex justify-between bg-gradient-to-t from-black/80 to-transparent px-1.5 pb-1 pt-3 text-[10px] text-white">
                      <span className="truncate">{nome}</span>
                      <span>{segs}s</span>
                    </span>
                  </button>
                  {it.tipo === "clipe" ? (
                    <button
                      type="button"
                      onClick={() => { setModo("clipe"); setPedido(it.v.pedido); setTroca((modeloStudio(it.v.modelo)?.id as ModeloStudioId) ?? null); caixaPedido.current?.focus(); }}
                      className="mt-1 inline-flex items-center gap-1 text-[10px] text-muted hover:text-text"
                    >
                      <RotateCcw size={10} /> {t.refazer}
                    </button>
                  ) : (
                    <p className="mt-1 max-w-32 truncate text-[10px] text-muted">{it.p.titulo}</p>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Janelas */}
      {verPlanos && (
        <div className="fixed inset-0 z-40 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={T.planos.titulo}>
          <button type="button" aria-label={t.fechar} onClick={() => setVerPlanos(false)} className="fade-in absolute inset-0 bg-[#06100d]/75 backdrop-blur-sm" />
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
      {recarga && <CompraStudio produto="studio-pacote" lang={lang} onClose={() => setRecarga(false)} />}
      {verMarcas && <JanelaMarcas lang={lang} marcas={marcas} limite={limiteMarcas} onClose={() => setVerMarcas(false)} onMudou={carregar} />}
      {verIndique && estado?.perfil?.codigo && <JanelaIndique lang={lang} codigo={estado.perfil.codigo} onClose={() => setVerIndique(false)} />}
      {acao && atualClipe && (
        <JanelaAcao
          lang={lang} acao={acao} video={atualClipe} marcas={marcas} limiteMarcas={limiteMarcas} onClose={() => setAcao(null)}
          onFeito={(j) => recebeu(j as Parameters<typeof recebeu>[0])} onMarcas={() => { setAcao(null); setVerMarcas(true); }} onSemCreditos={() => setRecarga(true)}
        />
      )}
    </div>
  );
}
