"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft, BadgeCheck, Captions, ChevronsLeft, Clapperboard, Cloud, CloudOff, Copy, Download, FolderOpen, Loader2, Maximize2, Music, Pause, Play, Redo2, Scissors, SlidersHorizontal,
  Trash2, Type, Undo2, X, ZoomIn, ZoomOut,
} from "lucide-react";
import Button from "@/components/ui/Button";
import { useIdioma } from "@/components/app/Idioma";
import { createClient } from "@/lib/supabase/client";
import { caixaTexto, desenhar, type Fonte, type Marca } from "@/lib/editor/desenhar";
import {
  ESTILO_LEGENDA, ESTILO_PADRAO, TAMANHO, TEXTOS_PRONTOS, clipeCartao, clipeEm, dividir, duracaoTotal, frasesDePalavras, lerEdicao, novaEdicao, novoClipe, novoId,
  posicoes, type Edicao, type Legendas, type Midia,
} from "@/lib/editor/modelo";
import { EDITOR_TEXTO } from "@/lib/editor/texto";
import { somParaWav } from "@/lib/editor/exportar";
import LinhaDoTempo, { type Selecao } from "./LinhaDoTempo";
import Propriedades from "./Propriedades";
import Paineis, { type Aba, type EdicaoSalva, type ItemBiblioteca } from "./Paineis";
import Exportar from "./Exportar";

type Info = { logado: boolean; demo: boolean; marcaDagua: boolean; biblioteca: ItemBiblioteca[]; marcas: Marca[]; edicoes: EdicaoSalva[] };
const RASCUNHO = "aura_editor_rascunho";

/** Tela estreita (celular): o editor troca as colunas por barra de ferramentas e gaveta. */
function useCelular() {
  const [sim, setSim] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(max-width: 767px)");
    const f = () => setSim(m.matches);
    f();
    m.addEventListener("change", f);
    return () => m.removeEventListener("change", f);
  }, []);
  return sim;
}
const fmt = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;

/** Lê duração e tamanho de um vídeo, foto ou áudio. */
function lerMidia(url: string, tipo: Midia["tipo"], nome: string): Promise<Midia> {
  return new Promise((ok, falha) => {
    if (tipo === "imagem") {
      const i = new Image();
      i.onload = () => ok({ url, nome, tipo, duracao: 3, largura: i.naturalWidth, altura: i.naturalHeight });
      i.onerror = falha;
      i.src = url;
      return;
    }
    const el = document.createElement(tipo === "video" ? "video" : "audio");
    el.preload = "metadata";
    el.onloadedmetadata = () => ok({ url, nome, tipo, duracao: Number.isFinite(el.duration) ? el.duration : 5, largura: (el as HTMLVideoElement).videoWidth, altura: (el as HTMLVideoElement).videoHeight });
    el.onerror = falha;
    el.src = url;
  });
}

/**
 * Editor de vídeo do Aura Studio, no estilo CapCut: mídia e recursos à esquerda, prévia no meio,
 * ajustes à direita e linha do tempo com trilhas embaixo. Tudo roda no navegador.
 */
export default function Editor() {
  const lang = useIdioma();
  const t = EDITOR_TEXTO[lang];
  const [info, setInfo] = useState<Info | null>(null);
  const [e, setE] = useState<Edicao>(() => novaEdicao("9:16", t.semTitulo));
  const [edicaoId, setEdicaoId] = useState<string | null>(null);
  const [sel, setSel] = useState<Selecao>(null);
  const [aba, setAba] = useState<Aba>("midia");
  const [tempo, setTempo] = useState(0);
  const [tocando, setTocando] = useState(false);
  const [pxs, setPxs] = useState(40);
  const [hist, setHist] = useState(0);
  const [salvo, setSalvo] = useState<"salvo" | "salvando" | "pendente" | "local">("local");
  const [enviando, setEnviando] = useState<number | null>(null);
  const [legendando, setLegendando] = useState(false);
  const [porFrase, setPorFrase] = useState(3);
  const [erro, setErro] = useState<string | null>(null);
  const [exportando, setExportando] = useState(false);
  const [folha, setFolha] = useState<Aba | "ajustes" | null>(null);
  const celular = useCelular();
  const fecharNoCelular = () => { if (celular) setFolha(null); };

  const eRef = useRef(e);
  eRef.current = e;
  const tempoRef = useRef(0);
  const tocandoRef = useRef(false);
  const base = useRef({ t: 0, inicio: 0 });
  const passado = useRef<Edicao[]>([]);
  const futuro = useRef<Edicao[]>([]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const palco = useRef<HTMLDivElement>(null);
  const videos = useRef(new Map<string, HTMLVideoElement>());
  const audios = useRef(new Map<string, HTMLAudioElement>());
  const imagens = useRef(new Map<string, HTMLImageElement>());
  const selRef = useRef(sel);
  selRef.current = sel;
  const marcasRef = useRef<Marca[]>([]);
  marcasRef.current = info?.marcas ?? [];
  const real = !!info?.logado && !info.demo;
  const total = duracaoTotal(e);

  // ---------- Desfazer / refazer ----------
  const mudar = useCallback((f: (e: Edicao) => Edicao) => setE((x) => f(x)), []);
  const comecarMudanca = useCallback(() => {
    passado.current.push(eRef.current);
    if (passado.current.length > 100) passado.current.shift();
    futuro.current = [];
    setHist((h) => h + 1);
  }, []);
  const aplicar = useCallback((f: (e: Edicao) => Edicao) => { comecarMudanca(); mudar(f); }, [comecarMudanca, mudar]);
  const desfazer = useCallback(() => {
    const p = passado.current.pop();
    if (!p) return;
    futuro.current.push(eRef.current);
    setE(p);
    setHist((h) => h + 1);
  }, []);
  const refazer = useCallback(() => {
    const f = futuro.current.pop();
    if (!f) return;
    passado.current.push(eRef.current);
    setE(f);
    setHist((h) => h + 1);
  }, []);

  // ---------- Carregar ----------
  const carregarInfo = useCallback(async () => {
    try {
      const j = (await (await fetch("/api/studio/editor", { cache: "no-store" })).json()) as Info;
      setInfo(j);
      return j;
    } catch {
      const j = { logado: false, demo: true, marcaDagua: true, biblioteca: [], marcas: [], edicoes: [] };
      setInfo(j);
      return j;
    }
  }, []);
  const abrir = useCallback(async (id: string) => {
    const j = await (await fetch(`/api/studio/editor?id=${id}`, { cache: "no-store" })).json().catch(() => null);
    const ed = lerEdicao(j?.edicao?.dados);
    if (!ed) return setErro(t.erros.generico);
    passado.current = [];
    futuro.current = [];
    setE({ ...ed, titulo: j.edicao.titulo });
    setEdicaoId(id);
    setSel(null);
    irPara(0);
    setSalvo("salvo");
    history.replaceState(null, "", `/app/studio/editor?id=${id}`);
  }, [t]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    (async () => {
      const j = await carregarInfo();
      const q = new URLSearchParams(location.search);
      const id = q.get("id");
      const comVideo = q.get("video") ?? q.get("projeto");
      if (id && /^[0-9a-f-]{36}$/i.test(id)) return abrir(id);
      if (comVideo) {
        const item = j.biblioteca.find((b) => b.id === comVideo);
        if (item) {
          const formato = (["9:16", "16:9", "1:1"].includes(item.formato) ? item.formato : "9:16") as Edicao["formato"];
          setE({ ...novaEdicao(formato, item.nome.slice(0, 60)), clipes: [novoClipe({ url: item.url, caminho: item.caminho, nome: item.nome, tipo: "video", duracao: item.duracao })] });
          return;
        }
      }
      try {
        const r = JSON.parse(localStorage.getItem(RASCUNHO) ?? "null") as { id: string | null; e: unknown } | null;
        let ed = lerEdicao(r?.e);
        if (ed && (ed.clipes.length || ed.textos.length)) {
          // Arquivos do computador abertos sem conta não sobrevivem a recarregar a página.
          const perdido = (m: Midia) => m.url.startsWith("blob:") && !m.caminho;
          const n = [...ed.clipes.map((c) => c.midia), ...ed.imagens.map((i) => i.midia), ...ed.audios.map((a) => a.midia)].filter(perdido).length;
          if (n) {
            ed = { ...ed, clipes: ed.clipes.filter((c) => !perdido(c.midia)), imagens: ed.imagens.filter((i) => !perdido(i.midia)), audios: ed.audios.filter((a) => !perdido(a.midia)) };
            setErro(t.perdidos(n));
          }
          setE(ed);
          setEdicaoId(r?.id ?? null);
          if (r?.id && j.logado && !j.demo) abrir(r.id);
        }
      } catch {
        /* sem rascunho */
      }
    })();
  }, [carregarInfo, abrir]);

  // ---------- Salvar (rascunho no navegador sempre; na conta, 3 s depois da última mudança) ----------
  const primeira = useRef(true);
  useEffect(() => {
    const k = setTimeout(() => { try { localStorage.setItem(RASCUNHO, JSON.stringify({ id: edicaoId, e })); } catch { /* cheio */ } }, 500);
    if (primeira.current) { primeira.current = false; return () => clearTimeout(k); }
    if (!real) { setSalvo("local"); return () => clearTimeout(k); }
    setSalvo("pendente");
    const s = setTimeout(() => salvar(), 3000);
    return () => { clearTimeout(k); clearTimeout(s); };
  }, [e]); // eslint-disable-line react-hooks/exhaustive-deps

  async function salvar() {
    if (!real) return;
    setSalvo("salvando");
    const r = await fetch("/api/studio/editor", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: edicaoId, titulo: eRef.current.titulo, formato: eRef.current.formato, dados: eRef.current }) }).catch(() => null);
    const j = r?.ok ? await r.json() : null;
    if (!j?.id) return setSalvo("pendente");
    if (!edicaoId) {
      setEdicaoId(j.id);
      history.replaceState(null, "", `/app/studio/editor?id=${j.id}`);
      setInfo((i) => (i ? { ...i, edicoes: [{ id: j.id, titulo: eRef.current.titulo, formato: eRef.current.formato, updated_at: j.salvo }, ...i.edicoes] } : i));
    }
    setSalvo("salvo");
  }

  // ---------- Mídia da prévia: um <video> por clipe, um <audio> por áudio, imagens em cache ----------
  useEffect(() => {
    const vs = videos.current;
    const ids = new Set(e.clipes.filter((c) => c.midia.tipo === "video" && c.midia.url && !c.cartao).map((c) => c.id));
    for (const [id, v] of vs) if (!ids.has(id)) { v.pause(); v.removeAttribute("src"); v.load(); vs.delete(id); }
    for (const c of e.clipes) {
      if (!ids.has(c.id)) continue;
      const atual = vs.get(c.id);
      if (atual && atual.dataset.url === c.midia.url) continue;
      const v = atual ?? document.createElement("video");
      v.crossOrigin = "anonymous";
      v.playsInline = true;
      v.preload = "auto";
      v.dataset.url = c.midia.url;
      v.src = c.midia.url;
      v.currentTime = c.corteIni;
      vs.set(c.id, v);
    }
    const as = audios.current;
    const aids = new Set(e.audios.map((a) => a.id));
    for (const [id, a] of as) if (!aids.has(id)) { a.pause(); as.delete(id); }
    for (const a of e.audios) {
      if (as.get(a.id)?.dataset.url === a.midia.url || !a.midia.url) continue;
      const el = new Audio();
      el.crossOrigin = "anonymous";
      el.preload = "auto";
      el.dataset.url = a.midia.url;
      el.src = a.midia.url;
      as.set(a.id, el);
    }
    const urls = [...e.clipes.filter((c) => c.midia.tipo === "imagem" && c.midia.url).map((c) => c.midia.url), ...e.imagens.map((i) => i.midia.url), ...(info?.marcas ?? []).flatMap((m) => (m.logo ? [m.logo] : []))];
    for (const u of urls) {
      if (imagens.current.has(u) || !u) continue;
      const i = new Image();
      i.crossOrigin = "anonymous";
      i.src = u;
      imagens.current.set(u, i);
    }
  }, [e.clipes, e.audios, e.imagens, info?.marcas]);
  useEffect(() => () => { for (const v of videos.current.values()) v.pause(); for (const a of audios.current.values()) a.pause(); }, []);

  // ---------- Tocar ----------
  const irPara = useCallback((s: number) => {
    tempoRef.current = Math.max(0, s);
    base.current = { t: tempoRef.current, inicio: performance.now() };
    setTempo(tempoRef.current);
  }, []);
  const tocar = useCallback((sim: boolean) => {
    if (sim && tempoRef.current >= duracaoTotal(eRef.current) - 0.05) tempoRef.current = 0;
    base.current = { t: tempoRef.current, inicio: performance.now() };
    tocandoRef.current = sim;
    setTocando(sim);
    if (!sim) { for (const v of videos.current.values()) v.pause(); for (const a of audios.current.values()) a.pause(); }
  }, []);

  useEffect(() => {
    let raf = 0;
    let ultimoUi = 0;
    const loop = (agora: number) => {
      raf = requestAnimationFrame(loop);
      const ed = eRef.current;
      const tot = duracaoTotal(ed);
      if (tocandoRef.current) {
        tempoRef.current = base.current.t + (agora - base.current.inicio) / 1000;
        if (tempoRef.current >= tot) { tempoRef.current = tot; tocar(false); }
      }
      const t0 = tempoRef.current;
      // Sincroniza vídeos
      const p = clipeEm(ed, t0);
      for (const [id, v] of videos.current) {
        const ativo = p && p.clipe.id === id;
        if (!ativo) { if (!v.paused) v.pause(); continue; }
        const c = p.clipe;
        const alvo = c.corteIni + (t0 - p.inicio) * c.velocidade;
        v.volume = Math.min(1, c.volume);
        v.muted = c.volume <= 0;
        if (v.playbackRate !== c.velocidade) v.playbackRate = c.velocidade;
        if (tocandoRef.current) {
          if (v.paused) { v.currentTime = alvo; v.play().catch(() => {}); }
          else if (Math.abs(v.currentTime - alvo) > 0.3) v.currentTime = alvo;
        } else if (!v.seeking && Math.abs(v.currentTime - alvo) > 0.04) v.currentTime = alvo;
      }
      // Sincroniza áudios
      for (const a of ed.audios) {
        const el = audios.current.get(a.id);
        if (!el) continue;
        const dentro = t0 >= a.inicio && t0 < a.inicio + a.duracao;
        if (!tocandoRef.current || !dentro) { if (!el.paused) el.pause(); continue; }
        const alvo = a.corteIni + (t0 - a.inicio);
        let g = a.volume;
        if (a.entrada > 0) g *= Math.min(1, (t0 - a.inicio) / a.entrada);
        if (a.saida > 0) g *= Math.min(1, (a.inicio + a.duracao - t0) / a.saida);
        el.volume = Math.max(0, Math.min(1, g));
        if (el.paused) { el.currentTime = alvo; el.play().catch(() => {}); }
        else if (Math.abs(el.currentTime - alvo) > 0.3) el.currentTime = alvo;
      }
      // Desenha
      const cv = canvas.current;
      if (cv) {
        const ctx = cv.getContext("2d")!;
        desenhar(ctx, ed, t0, cv.width, cv.height, {
          quadro: (c) => {
            if (c.midia.tipo === "imagem") { const i = imagens.current.get(c.midia.url); return i?.complete && i.naturalWidth ? i : null; }
            const v = videos.current.get(c.id);
            return v && v.readyState >= 2 ? (v as Fonte) : null;
          },
          imagem: (u) => { const i = imagens.current.get(u); return i?.complete && i.naturalWidth ? i : null; },
          marca: (id) => marcasRef.current.find((m) => m.id === id) ?? null,
          marcaDagua: false,
          semAnimacao: !tocandoRef.current,
        });
        // Contorno do item escolhido (só na prévia)
        const s = selRef.current;
        const W = cv.width;
        const H = cv.height;
        let caixa: { x: number; y: number; w: number; h: number } | null = null;
        if (s?.tipo === "texto") {
          const x = ed.textos.find((i) => i.id === s.id);
          if (x && t0 >= x.inicio && t0 < x.inicio + x.duracao) caixa = caixaTexto(ctx, W, x.texto, x.estilo, x.x, x.y, H);
        } else if (s?.tipo === "imagem") {
          const x = ed.imagens.find((i) => i.id === s.id);
          const im = x && imagens.current.get(x.midia.url);
          if (x && im?.naturalWidth && t0 >= x.inicio && t0 < x.inicio + x.duracao) {
            const w = x.largura * W;
            const h = w * (im.naturalHeight / im.naturalWidth);
            caixa = { x: x.x * W - w / 2, y: x.y * H - h / 2, w, h };
          }
        }
        if (caixa) {
          ctx.strokeStyle = "#60a5fa";
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 4]);
          ctx.strokeRect(caixa.x - 6, caixa.y - 6, caixa.w + 12, caixa.h + 12);
          ctx.setLineDash([]);
        }
      }
      if (agora - ultimoUi > 66) { ultimoUi = agora; setTempo(t0); }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [tocar]);

  // Tamanho do canvas da prévia (resolução reduzida para ficar leve).
  const tam = TAMANHO[e.formato];
  const kPrevia = 640 / Math.max(tam.w, tam.h);
  const wPrevia = Math.round(tam.w * kPrevia);
  const hPrevia = Math.round(tam.h * kPrevia);
  // Tamanho na tela: o maior que cabe no palco, sem distorcer.
  const [palcoTam, setPalcoTam] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = palco.current;
    if (!el) return;
    const ro = new ResizeObserver(([x]) => setPalcoTam({ w: x.contentRect.width, h: x.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const margem = celular ? 12 : 24;
  const kTela = Math.max(0.05, Math.min((palcoTam.w - margem) / tam.w, (palcoTam.h - margem) / tam.h));
  const tamTela = { w: Math.round(tam.w * kTela), h: Math.round(tam.h * kTela) };

  // ---------- Arrastar texto/imagem na prévia ----------
  function tocarPrevia(ev: React.PointerEvent<HTMLCanvasElement>) {
    const cv = canvas.current!;
    const r = cv.getBoundingClientRect();
    const nx = (ev.clientX - r.left) / r.width;
    const ny = (ev.clientY - r.top) / r.height;
    const t0 = tempoRef.current;
    const ctx = cv.getContext("2d")!;
    const W = cv.width;
    const H = cv.height;
    const dentro = (b: { x: number; y: number; w: number; h: number }) => nx * W >= b.x - 8 && nx * W <= b.x + b.w + 8 && ny * H >= b.y - 8 && ny * H <= b.y + b.h + 8;
    let alvo: { tipo: "texto" | "imagem"; id: string; x: number; y: number } | null = null;
    for (const x of [...e.textos].reverse()) {
      if (t0 < x.inicio || t0 >= x.inicio + x.duracao) continue;
      if (dentro(caixaTexto(ctx, W, x.texto, x.estilo, x.x, x.y, H))) { alvo = { tipo: "texto", id: x.id, x: x.x, y: x.y }; break; }
    }
    if (!alvo) for (const x of [...e.imagens].reverse()) {
      const im = imagens.current.get(x.midia.url);
      if (!im?.naturalWidth || t0 < x.inicio || t0 >= x.inicio + x.duracao) continue;
      const w = x.largura * W;
      const h = w * (im.naturalHeight / im.naturalWidth);
      if (dentro({ x: x.x * W - w / 2, y: x.y * H - h / 2, w, h })) { alvo = { tipo: "imagem", id: x.id, x: x.x, y: x.y }; break; }
    }
    if (!alvo) {
      const p = clipeEm(e, t0);
      setSel(p ? { tipo: "clipe", id: p.clipe.id } : null);
      return;
    }
    const a = alvo;
    setSel({ tipo: a.tipo, id: a.id });
    let comecou = false;
    const m = (p: PointerEvent) => {
      const dx = (p.clientX - ev.clientX) / r.width;
      const dy = (p.clientY - ev.clientY) / r.height;
      if (!comecou && Math.abs(dx) + Math.abs(dy) < 0.005) return;
      if (!comecou) comecarMudanca();
      comecou = true;
      const x = Math.min(0.98, Math.max(0.02, a.x + dx));
      const y = Math.min(0.98, Math.max(0.02, a.y + dy));
      const lista = a.tipo === "texto" ? "textos" : "imagens";
      mudar((ed) => ({ ...ed, [lista]: (ed[lista] as { id: string }[]).map((i) => (i.id === a.id ? { ...i, x, y } : i)) }));
    };
    const u = () => { window.removeEventListener("pointermove", m); window.removeEventListener("pointerup", u); };
    window.addEventListener("pointermove", m);
    window.addEventListener("pointerup", u);
  }

  // ---------- Ações ----------
  const apagarSel = useCallback(() => {
    const s = selRef.current;
    if (!s) return;
    aplicar((ed) => ({
      ...ed,
      clipes: s.tipo === "clipe" ? ed.clipes.filter((c) => c.id !== s.id) : ed.clipes,
      textos: s.tipo === "texto" ? ed.textos.filter((c) => c.id !== s.id) : ed.textos,
      imagens: s.tipo === "imagem" ? ed.imagens.filter((c) => c.id !== s.id) : ed.imagens,
      audios: s.tipo === "audio" ? ed.audios.filter((c) => c.id !== s.id) : ed.audios,
      legendas: s.tipo === "frase" && ed.legendas ? { ...ed.legendas, frases: ed.legendas.frases.filter((f) => f.id !== s.id) } : ed.legendas,
    }));
    setSel(null);
  }, [aplicar]);
  const duplicarSel = useCallback(() => {
    const s = selRef.current;
    if (!s) return;
    const id = novoId();
    aplicar((ed) => {
      if (s.tipo === "clipe") { const i = ed.clipes.findIndex((c) => c.id === s.id); return i < 0 ? ed : { ...ed, clipes: [...ed.clipes.slice(0, i + 1), { ...ed.clipes[i], id }, ...ed.clipes.slice(i + 1)] }; }
      if (s.tipo === "frase" && ed.legendas) { const f = ed.legendas.frases.find((x) => x.id === s.id); return f ? { ...ed, legendas: { ...ed.legendas, frases: [...ed.legendas.frases, { ...f, id, inicio: f.fim, fim: f.fim + (f.fim - f.inicio) }] } } : ed; }
      const lista = s.tipo === "texto" ? "textos" : s.tipo === "imagem" ? "imagens" : "audios";
      const x = (ed[lista] as { id: string; inicio: number; duracao: number }[]).find((i) => i.id === s.id);
      return x ? { ...ed, [lista]: [...ed[lista], { ...x, id, inicio: x.inicio + x.duracao }] } : ed;
    });
    setSel({ tipo: s.tipo, id });
  }, [aplicar]);
  const dividirAqui = useCallback(() => {
    const t0 = tempoRef.current;
    const s = selRef.current;
    if (s && s.tipo !== "clipe") {
      // Itens livres: corta em dois no ponto da agulha.
      const id = novoId();
      aplicar((ed) => {
        if (s.tipo === "frase" && ed.legendas) {
          const f = ed.legendas.frases.find((x) => x.id === s.id);
          if (!f || t0 <= f.inicio + 0.1 || t0 >= f.fim - 0.1) return ed;
          return { ...ed, legendas: { ...ed.legendas, frases: ed.legendas.frases.flatMap((x) => (x.id === s.id ? [{ ...x, fim: t0 }, { ...x, id, inicio: t0 }] : [x])) } };
        }
        const lista = s.tipo === "texto" ? "textos" : s.tipo === "imagem" ? "imagens" : "audios";
        return {
          ...ed,
          [lista]: (ed[lista] as { id: string; inicio: number; duracao: number; corteIni?: number }[]).flatMap((x) => {
            if (x.id !== s.id || t0 <= x.inicio + 0.1 || t0 >= x.inicio + x.duracao - 0.1) return [x];
            const d = t0 - x.inicio;
            const b = { ...x, id, inicio: t0, duracao: x.duracao - d, ...(x.corteIni !== undefined ? { corteIni: x.corteIni + d } : {}) };
            return [{ ...x, duracao: d }, b];
          }),
        };
      });
      return;
    }
    aplicar((ed) => dividir(ed, t0));
  }, [aplicar]);

  // Atalhos de teclado
  useEffect(() => {
    const k = (ev: KeyboardEvent) => {
      const alvo = ev.target as HTMLElement;
      if (alvo.closest("input, textarea, select, [contenteditable]")) return;
      const ctrl = ev.ctrlKey || ev.metaKey;
      if (ev.code === "Space") { ev.preventDefault(); tocar(!tocandoRef.current); }
      else if (ctrl && ev.key.toLowerCase() === "z") { ev.preventDefault(); if (ev.shiftKey) refazer(); else desfazer(); }
      else if (ctrl && ev.key.toLowerCase() === "y") { ev.preventDefault(); refazer(); }
      else if (ctrl && ev.key.toLowerCase() === "d") { ev.preventDefault(); duplicarSel(); }
      else if (ctrl && ev.key.toLowerCase() === "s") { ev.preventDefault(); salvar(); }
      else if (ev.key === "Delete" || ev.key === "Backspace") { ev.preventDefault(); apagarSel(); }
      else if (ev.key.toLowerCase() === "s" && !ctrl) { ev.preventDefault(); dividirAqui(); }
      else if (ev.key === "ArrowRight") { ev.preventDefault(); irPara(tempoRef.current + (ev.shiftKey ? 1 : 1 / 30)); }
      else if (ev.key === "ArrowLeft") { ev.preventDefault(); irPara(tempoRef.current - (ev.shiftKey ? 1 : 1 / 30)); }
      else if (ev.key === "Home") { ev.preventDefault(); irPara(0); }
      else if (ev.key === "+" || ev.key === "=") setPxs((p) => Math.min(240, p * 1.25));
      else if (ev.key === "-") setPxs((p) => Math.max(6, p / 1.25));
      else if (ev.key === "Escape") setSel(null);
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [tocar, desfazer, refazer, duplicarSel, apagarSel, dividirAqui, irPara]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- Enviar arquivos ----------
  async function enviarArquivo(f: Blob, tipo: string, destino: "midia" | "exportado"): Promise<{ caminho: string; url: string | null } | null> {
    if (!real) return null;
    const r = await fetch("/api/studio/editor/envio", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tipo, tamanho: f.size, destino }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { setErro(t.erros[j.erro] ?? t.erros.generico); return null; }
    const { error } = await createClient().storage.from("studio").uploadToSignedUrl(j.caminho, j.token, f, { contentType: tipo });
    if (error) { setErro(t.erros.generico); return null; }
    return { caminho: j.caminho, url: j.url };
  }
  async function aoEnviar(f: File, para: "clipe" | "audio" | "imagem") {
    setErro(null);
    const tipo: Midia["tipo"] = f.type.startsWith("video/") ? "video" : f.type.startsWith("image/") ? "imagem" : f.type.startsWith("audio/") ? "audio" : "video";
    if (f.size > 100 * 1024 * 1024) return setErro(t.erros.arquivo_grande);
    const local = URL.createObjectURL(f);
    let midia: Midia;
    try {
      midia = await lerMidia(local, tipo, f.name.replace(/\.[^.]+$/, "").slice(0, 60));
    } catch {
      return setErro(t.erros.tipo_arquivo);
    }
    if (real) {
      setEnviando(-1);
      const r = await enviarArquivo(f, f.type, "midia");
      setEnviando(null);
      if (!r) return;
      midia = { ...midia, caminho: r.caminho };
    }
    if (tipo === "audio") return adicionarAudio(midia);
    if (para === "imagem" && tipo === "imagem") return adicionarImagem(midia);
    adicionarClipe(midia);
  }
  function adicionarClipe(m: Midia) {
    const c = novoClipe(m);
    aplicar((ed) => {
      // Primeiro vídeo: o formato do projeto acompanha o do vídeo.
      let formato = ed.formato;
      if (!ed.clipes.length && m.largura && m.altura) formato = m.largura > m.altura * 1.2 ? "16:9" : m.altura > m.largura * 1.2 ? "9:16" : "1:1";
      return { ...ed, formato, clipes: [...ed.clipes, c] };
    });
    setSel({ tipo: "clipe", id: c.id });
  }
  function adicionarAudio(m: Midia) {
    const id = novoId();
    aplicar((ed) => ({ ...ed, audios: [...ed.audios, { id, inicio: 0, midia: m, corteIni: 0, duracao: Math.min(m.duracao, Math.max(duracaoTotal(ed), 5)), volume: 0.8, entrada: 0.5, saida: 1.5 }] }));
    setSel({ tipo: "audio", id });
  }
  function adicionarImagem(m: Midia) {
    const id = novoId();
    aplicar((ed) => ({ ...ed, imagens: [...ed.imagens, { id, inicio: tempoRef.current, duracao: Math.max(2, Math.min(5, duracaoTotal(ed) - tempoRef.current)), midia: m, x: 0.5, y: 0.5, largura: 0.4, opacidade: 1, animacao: "aparecer" }] }));
    setSel({ tipo: "imagem", id });
  }
  function adicionarTexto(presetId: string) {
    const p = TEXTOS_PRONTOS.find((x) => x.id === presetId)!;
    const id = novoId();
    aplicar((ed) => ({ ...ed, textos: [...ed.textos, { id, inicio: tempoRef.current, duracao: 3, texto: p.texto[lang], x: 0.5, y: p.y, estilo: { ...ESTILO_PADRAO, ...p.estilo }, animacao: p.animacao }] }));
    setSel({ tipo: "texto", id });
  }
  function adicionarLogo(m: Marca) {
    if (!m.logo) return;
    const id = novoId();
    aplicar((ed) => ({ ...ed, imagens: [...ed.imagens, { id, inicio: 0, duracao: Math.max(3, posicoes(ed.clipes).at(-1)?.fim ?? 5), midia: { url: m.logo!, nome: m.nome, tipo: "imagem", duracao: 0 }, x: 0.84, y: 0.08, largura: 0.22, opacidade: 0.9, animacao: "nenhuma" }] }));
    setSel({ tipo: "imagem", id });
  }
  function adicionarCartao(marcaId: string) {
    const c = clipeCartao(marcaId);
    aplicar((ed) => ({ ...ed, clipes: [...ed.clipes, c] }));
    setSel({ tipo: "clipe", id: c.id });
  }
  function mudarLegendas(l: Legendas | null) { aplicar((ed) => ({ ...ed, legendas: l })); }
  function fraseManual() {
    const id = novoId();
    const t0 = tempoRef.current;
    aplicar((ed) => ({ ...ed, legendas: { ...(ed.legendas ?? { estilo: ESTILO_LEGENDA, y: 0.72, destaque: "#FACC15", frases: [] }), frases: [...(ed.legendas?.frases ?? []), { id, inicio: t0, fim: t0 + 1.5, texto: lang === "en" ? "New line" : "Nova frase" }] } }));
    setSel({ tipo: "frase", id });
  }
  async function legendaAuto() {
    setErro(null);
    if (total > 180) return setErro(t.erros.longo);
    setLegendando(true);
    try {
      const wav = await somParaWav(eRef.current);
      if (!wav) return setErro(t.legSemSom);
      const audio = await new Promise<string>((ok) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.readAsDataURL(wav); });
      const r = await fetch("/api/studio/editor/legenda", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ audio, lang }) });
      const j = await r.json().catch(() => ({}));
      if (j.erro === "demo") return setErro(t.legDemo);
      if (!r.ok) return setErro(t.erros[j.erro] ?? t.erros.generico);
      if (!j.palavras?.length) return setErro(t.legSemSom);
      const frases = frasesDePalavras(j.palavras, porFrase);
      aplicar((ed) => ({ ...ed, legendas: { estilo: ed.legendas?.estilo ?? ESTILO_LEGENDA, y: ed.legendas?.y ?? 0.72, destaque: ed.legendas?.destaque ?? "#FACC15", frases } }));
    } catch {
      setErro(t.erros.generico);
    } finally {
      setLegendando(false);
    }
  }
  async function apagarEdicao(id: string) {
    await fetch(`/api/studio/editor?id=${id}`, { method: "DELETE" });
    setInfo((i) => (i ? { ...i, edicoes: i.edicoes.filter((x) => x.id !== id) } : i));
    if (id === edicaoId) novoProjeto();
  }
  function novoProjeto() {
    passado.current = [];
    futuro.current = [];
    setE(novaEdicao(eRef.current.formato, t.semTitulo));
    setEdicaoId(null);
    setSel(null);
    irPara(0);
    history.replaceState(null, "", "/app/studio/editor");
  }

  const abas: { id: Aba; Icone: React.ComponentType<{ size?: number }> }[] = useMemo(() => [
    { id: "midia", Icone: Clapperboard }, { id: "texto", Icone: Type }, { id: "legenda", Icone: Captions }, { id: "audio", Icone: Music }, { id: "elementos", Icone: BadgeCheck }, { id: "projetos", Icone: FolderOpen },
  ], []);
  const estadoSalvo = salvo === "salvo" ? t.salvo : salvo === "salvando" ? t.salvando : salvo === "pendente" ? t.naoSalvo : t.soNeste;
  void hist;

  const paineis = (
    <Paineis
      aba={aba} t={t} lang={lang} e={e} biblioteca={info?.biblioteca ?? []} marcas={info?.marcas ?? []} edicoes={info?.edicoes ?? []} edicaoId={edicaoId}
      logado={!!info?.logado} demo={!!info?.demo} enviando={enviando} legendando={legendando} porFrase={porFrase}
      onEnviar={(f, para) => { fecharNoCelular(); aoEnviar(f, para); }}
      onClipe={(m) => { fecharNoCelular(); adicionarClipe(m); }}
      onAudio={(m) => { fecharNoCelular(); adicionarAudio(m); }}
      onImagem={(m) => { fecharNoCelular(); adicionarImagem(m); }}
      onTexto={(id) => { fecharNoCelular(); adicionarTexto(id); }}
      onCartao={(id) => { fecharNoCelular(); adicionarCartao(id); }}
      onLogo={(m) => { fecharNoCelular(); adicionarLogo(m); }}
      onLegendaAuto={legendaAuto} onFraseManual={() => { fecharNoCelular(); fraseManual(); }} mudarLegendas={mudarLegendas} setPorFrase={setPorFrase}
      onAbrir={(id) => { fecharNoCelular(); abrir(id); }} onApagarEdicao={apagarEdicao} onNova={() => { fecharNoCelular(); novoProjeto(); }}
    />
  );
  const propriedades = <Propriedades t={t} e={e} sel={sel} marcas={info?.marcas ?? []} mudar={mudar} comecarMudanca={comecarMudanca} onDividir={dividirAqui} onDuplicar={duplicarSel} onApagar={() => { apagarSel(); setFolha(null); }} />;
  const botaoIcone = "grid h-9 w-9 place-items-center rounded-lg text-muted hover:bg-ink/5 hover:text-text disabled:opacity-30";

  return (
    <div className="flex h-full flex-col overflow-hidden bg-bg">
      {/* Topo */}
      <header className="flex shrink-0 items-center gap-1 border-b border-line px-2 py-1.5 sm:gap-2 sm:px-3 sm:py-2">
        <Link href="/app/studio" aria-label={t.voltar} className="inline-flex h-9 items-center gap-1 rounded-lg px-2 text-xs text-muted hover:bg-ink/5 hover:text-text"><ArrowLeft size={15} /> <span className="hidden sm:inline">{t.voltar}</span></Link>
        <input value={e.titulo} onChange={(ev) => mudar((ed) => ({ ...ed, titulo: ev.target.value.slice(0, 80) }))} aria-label="Título" className="min-w-0 max-w-[16rem] flex-1 rounded-lg bg-transparent px-2 py-1 text-sm font-semibold outline-none hover:bg-ink/5 focus:bg-ink/5" />
        <span className="hidden items-center gap-1 text-[11px] text-muted lg:inline-flex">{salvo === "local" ? <CloudOff size={12} /> : salvo === "salvando" ? <Loader2 size={12} className="animate-spin" /> : <Cloud size={12} />}{estadoSalvo}</span>
        <div className="ml-auto flex shrink-0 items-center gap-0.5 sm:gap-1">
          <button type="button" onClick={desfazer} disabled={!passado.current.length} title={t.desfazer} aria-label={t.desfazer} className={botaoIcone}><Undo2 size={17} /></button>
          <button type="button" onClick={refazer} disabled={!futuro.current.length} title={t.refazer} aria-label={t.refazer} className={botaoIcone}><Redo2 size={17} /></button>
          {real && salvo !== "salvo" && <Button size="sm" variant="secondary" onClick={salvar} className="hidden sm:inline-flex">{t.salvar}</Button>}
          <Button size="sm" onClick={() => { tocar(false); setExportando(true); }} disabled={!e.clipes.length && !e.textos.length} aria-label={t.exportar}><Download size={14} /> <span className="hidden sm:inline">{t.exportar}</span></Button>
        </div>
      </header>
      {erro && <p className="shrink-0 border-b border-red-500/20 bg-red-500/10 px-4 py-1.5 text-xs text-red-600 dark:text-red-300" role="alert">{erro} <button type="button" onClick={() => setErro(null)} className="ml-2 underline">ok</button></p>}

      <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[56px_240px_minmax(0,1fr)_250px] xl:grid-cols-[56px_270px_minmax(0,1fr)_280px]">
        {/* Abas (computador e tablet) */}
        <nav className="hidden flex-col gap-1 border-r border-line p-1.5 md:flex" aria-label={t.titulo}>
          {abas.map(({ id, Icone }) => (
            <button key={id} type="button" aria-pressed={aba === id} onClick={() => setAba(id)} className={`flex flex-col items-center gap-0.5 rounded-lg py-2 text-[9px] transition-colors ${aba === id ? "bg-primary/15 text-text" : "text-muted hover:bg-ink/5 hover:text-text"}`}>
              <Icone size={17} />{t.abas[id]}
            </button>
          ))}
        </nav>
        <aside className="hidden overflow-y-auto border-r border-line md:block">{!celular && paineis}</aside>

        {/* Prévia */}
        <section className="flex min-h-0 min-w-0 flex-col">
          <div ref={palco} className="relative grid min-h-0 flex-1 place-items-center overflow-hidden bg-[#03060f]">
            <canvas
              ref={canvas}
              width={wPrevia}
              height={hPrevia}
              onPointerDown={tocarPrevia}
              className="touch-none rounded-md shadow-2xl ring-1 ring-white/10"
              style={{ width: tamTela.w, height: tamTela.h }}
            />
          </div>
          <div className="flex shrink-0 items-center justify-center gap-1 border-t border-line px-2 py-1 text-xs sm:gap-2 sm:px-3 sm:py-1.5">
            <button type="button" onClick={() => irPara(0)} title={t.inicioBtn} aria-label={t.inicioBtn} className={botaoIcone}><ChevronsLeft size={17} /></button>
            <button type="button" onClick={() => tocar(!tocando)} title={tocando ? t.pausar : t.tocar} aria-label={tocando ? t.pausar : t.tocar} className="grid h-10 w-10 place-items-center rounded-full bg-primary text-white hover:opacity-90">{tocando ? <Pause size={17} /> : <Play size={17} className="ml-0.5" />}</button>
            <span className="w-24 text-center tabular-nums text-muted sm:w-28">{fmt(tempo)} / {fmt(total)}</span>
            <button type="button" onClick={dividirAqui} title={t.dividir} aria-label={t.dividir} className={botaoIcone}><Scissors size={16} /></button>
            <button type="button" onClick={() => palco.current?.requestFullscreen?.().catch(() => {})} title={t.telaCheia} aria-label={t.telaCheia} className={botaoIcone}><Maximize2 size={16} /></button>
          </div>
        </section>

        {/* Ajustes (computador e tablet) */}
        <aside className="hidden overflow-y-auto border-l border-line p-3 md:block" aria-label={t.props}>{!celular && propriedades}</aside>
      </div>

      {/* Linha do tempo */}
      <div className="flex h-[34%] min-h-[150px] shrink-0 flex-col border-t border-line md:h-[38%] md:min-h-[190px]">
        <div className="flex shrink-0 items-center gap-2 bg-[#0b1020] px-3 py-1 text-white/70">
          <span className="hidden text-[10px] uppercase tracking-wider sm:inline">{t.zoom}</span>
          <button type="button" onClick={() => setPxs((p) => Math.max(6, p / 1.25))} aria-label={`${t.zoom} -`} className="grid h-7 w-7 place-items-center rounded hover:bg-white/10"><ZoomOut size={14} /></button>
          <input type="range" min={6} max={240} value={pxs} onChange={(ev) => setPxs(Number(ev.target.value))} className="w-24 accent-blue-500 sm:w-28" aria-label={t.zoom} />
          <button type="button" onClick={() => setPxs((p) => Math.min(240, p * 1.25))} aria-label={`${t.zoom} +`} className="grid h-7 w-7 place-items-center rounded hover:bg-white/10"><ZoomIn size={14} /></button>
          <span className="ml-auto hidden text-[10px] text-white/40 lg:inline">{t.atalhos}</span>
        </div>
        <div className="min-h-0 flex-1">
          <LinhaDoTempo e={e} t={t} tempo={tempo} pxs={pxs} sel={sel} compacto={celular} onSel={setSel} onTempo={(s) => { if (tocandoRef.current) tocar(false); irPara(s); }} mudar={mudar} comecarMudanca={comecarMudanca} />
        </div>
      </div>

      {/* Celular: ações do item escolhido + barra de ferramentas */}
      {celular && sel && (
        <div className="flex shrink-0 items-center gap-1 overflow-x-auto border-t border-line bg-surface px-2 py-1.5">
          <button type="button" onClick={() => setFolha("ajustes")} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-medium text-white"><SlidersHorizontal size={14} /> {t.props}</button>
          {<button type="button" onClick={dividirAqui} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-line px-3 text-xs"><Scissors size={14} /> {t.dividir.replace(/ \(.*\)/, "")}</button>}
          <button type="button" onClick={duplicarSel} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-line px-3 text-xs"><Copy size={14} /> {t.duplicar.replace(/ \(.*\)/, "")}</button>
          <button type="button" onClick={apagarSel} className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-line px-3 text-xs text-red-500"><Trash2 size={14} /> {t.apagarSel.replace(/ \(.*\)/, "")}</button>
          <button type="button" onClick={() => setSel(null)} aria-label={t.fechar} className="ml-auto grid h-9 w-9 shrink-0 place-items-center rounded-lg text-muted"><X size={16} /></button>
        </div>
      )}
      <nav className="flex shrink-0 justify-around border-t border-line bg-surface px-1 pb-[max(env(safe-area-inset-bottom),4px)] pt-1 md:hidden" aria-label={t.titulo}>
        {abas.map(({ id, Icone }) => (
          <button key={id} type="button" aria-pressed={folha === id} onClick={() => { setAba(id); setFolha(folha === id ? null : id); }} className={`flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-lg py-1.5 text-[10px] ${folha === id ? "text-primary" : "text-muted"}`}>
            <Icone size={19} /><span className="truncate">{t.abas[id]}</span>
          </button>
        ))}
      </nav>

      {/* Celular: gaveta que sobe de baixo com o painel ou os ajustes */}
      {celular && folha && (
        <div className="fixed inset-0 z-40 flex flex-col justify-end" role="dialog" aria-modal="true" aria-label={folha === "ajustes" ? t.props : t.abas[folha]}>
          <button type="button" aria-label={t.fechar} onClick={() => setFolha(null)} className="absolute inset-0 bg-black/40" />
          <div className="relative flex max-h-[62dvh] flex-col rounded-t-3xl border-t border-line bg-bg shadow-elev">
            <div className="flex shrink-0 items-center justify-between px-4 pb-1 pt-2">
              <span className="absolute left-1/2 top-1.5 h-1 w-10 -translate-x-1/2 rounded-full bg-ink/20" aria-hidden="true" />
              <p className="pt-2 text-sm font-semibold">{folha === "ajustes" ? t.props : t.abas[folha]}</p>
              <button type="button" onClick={() => setFolha(null)} aria-label={t.fechar} className="mt-1 grid h-9 w-9 place-items-center rounded-lg text-muted hover:bg-ink/5"><X size={18} /></button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[max(env(safe-area-inset-bottom),12px)]">
              {folha === "ajustes" ? <div className="p-4 pt-1">{propriedades}</div> : paineis}
            </div>
          </div>
        </div>
      )}

      {exportando && (
        <Exportar t={t} e={e} marcas={info?.marcas ?? []} marcaDagua={info?.marcaDagua ?? true} podeGuardar={real} lang={lang} onClose={() => setExportando(false)} enviarArquivo={(f, tipo, d) => enviarArquivo(f, tipo, d)} />
      )}
    </div>
  );
}
