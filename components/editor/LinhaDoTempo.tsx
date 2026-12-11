"use client";

import { useRef } from "react";
import { Captions, Film, Image as ImageIcon, Music, Type } from "lucide-react";
import { durClipe, duracaoTotal, posicoes, type Edicao } from "@/lib/editor/modelo";
import type { EditorTexto } from "@/lib/editor/texto";

export type Selecao = { tipo: "clipe" | "texto" | "imagem" | "audio" | "frase"; id: string } | null;
type Itens = "textos" | "imagens" | "audios";

const ALT = 40;
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** Distribui itens que se sobrepõem em faixas (como no CapCut). */
function faixas<T extends { id: string; inicio: number; duracao: number }>(lista: T[]) {
  const fins: number[] = [];
  return lista
    .slice()
    .sort((a, b) => a.inicio - b.inicio)
    .map((x) => {
      let f = fins.findIndex((fim) => fim <= x.inicio + 1e-3);
      if (f < 0) f = fins.push(0) - 1;
      fins[f] = x.inicio + x.duracao;
      return { x, faixa: f };
    });
}

export default function LinhaDoTempo({
  e, t, tempo, pxs, sel, compacto = false, onSel, onTempo, mudar, comecarMudanca,
}: {
  e: Edicao; t: EditorTexto; tempo: number; pxs: number; sel: Selecao; onSel: (s: Selecao) => void; onTempo: (t: number) => void;
  /** Celular: rótulos só com ícone, pontas maiores e toque que rola a linha em vez de arrastar. */
  compacto?: boolean;
  /** Muda a edição sem guardar no "desfazer" (durante o arraste). */
  mudar: (f: (e: Edicao) => Edicao) => void;
  /** Guarda o estado atual no "desfazer" (no começo de um arraste). */
  comecarMudanca: () => void;
}) {
  const caixa = useRef<HTMLDivElement>(null);
  const ROTULO = compacto ? 34 : 92;
  // No toque, o primeiro toque só escolhe o item (e deixa rolar a linha); com o item escolhido, arrastar move.
  const soEscolher = (ev: React.PointerEvent, id: string) => ev.pointerType !== "mouse" && sel?.id !== id;
  const total = Math.max(duracaoTotal(e) + 5, 20);
  const largura = total * pxs;
  const pos = posicoes(e.clipes);

  const tempoDoX = (clientX: number) => {
    const r = caixa.current!.getBoundingClientRect();
    return Math.max(0, (clientX - r.left + caixa.current!.scrollLeft - ROTULO) / pxs);
  };
  function arrastar(ev: React.PointerEvent, mover: (dx: number, ev: PointerEvent) => void, fim?: () => void) {
    ev.stopPropagation();
    ev.preventDefault();
    const x0 = ev.clientX;
    let comecou = false;
    const m = (p: PointerEvent) => {
      if (!comecou && Math.abs(p.clientX - x0) < 3) return;
      if (!comecou) comecarMudanca();
      comecou = true;
      mover((p.clientX - x0) / pxs, p);
    };
    const u = () => {
      window.removeEventListener("pointermove", m);
      window.removeEventListener("pointerup", u);
      fim?.();
    };
    window.addEventListener("pointermove", m);
    window.addEventListener("pointerup", u);
    window.addEventListener("pointercancel", u, { once: true });
  }

  // Agulha / régua
  function clicarRegua(ev: React.PointerEvent) {
    onTempo(tempoDoX(ev.clientX));
    const m = (p: PointerEvent) => onTempo(tempoDoX(p.clientX));
    const u = () => { window.removeEventListener("pointermove", m); window.removeEventListener("pointerup", u); };
    window.addEventListener("pointermove", m);
    window.addEventListener("pointerup", u);
  }

  // Clipe: arrastar o meio reordena; as pontas cortam.
  function arrastarClipe(ev: React.PointerEvent, id: string, lado: "meio" | "esq" | "dir") {
    if (lado === "meio" && soEscolher(ev, id)) return onSel({ tipo: "clipe", id });
    onSel({ tipo: "clipe", id });
    const c0 = e.clipes.find((c) => c.id === id)!;
    if (lado === "meio") {
      arrastar(ev, (_dx, p) => {
        const tx = tempoDoX(p.clientX);
        mudar((ed) => {
          const resto = ed.clipes.filter((c) => c.id !== id);
          const ps = posicoes(resto);
          let i = ps.findIndex((x) => tx < (x.inicio + x.fim) / 2);
          if (i < 0) i = resto.length;
          const c = ed.clipes.find((x) => x.id === id)!;
          const novo = [...resto.slice(0, i), c, ...resto.slice(i)];
          return novo.every((x, k) => x.id === ed.clipes[k].id) ? ed : { ...ed, clipes: novo };
        });
      });
      return;
    }
    const maxFonte = c0.midia.tipo === "imagem" || c0.cartao ? 600 : c0.midia.duracao;
    arrastar(ev, (dx) => {
      const d = dx * c0.velocidade;
      mudar((ed) => ({
        ...ed,
        clipes: ed.clipes.map((c) => {
          if (c.id !== id) return c;
          if (lado === "esq") {
            if (c0.midia.tipo === "imagem" || c0.cartao) return { ...c, corteFim: Math.max(0.3, c0.corteFim - d) };
            return { ...c, corteIni: Math.min(Math.max(0, c0.corteIni + d), c0.corteFim - 0.2) };
          }
          return { ...c, corteFim: Math.max(c0.corteIni + 0.2, Math.min(maxFonte, c0.corteFim + d)) };
        }),
      }));
    });
  }

  // Itens livres (texto, imagem, áudio, frase de legenda): mover e esticar.
  function arrastarItem(ev: React.PointerEvent, lista: Itens | "frases", id: string, lado: "meio" | "esq" | "dir") {
    const tipo = lista === "textos" ? "texto" : lista === "imagens" ? "imagem" : lista === "audios" ? "audio" : "frase";
    onSel({ tipo, id });
    if (lado === "meio" && soEscolher(ev, id)) return;
    if (lista === "frases") {
      const f0 = e.legendas!.frases.find((f) => f.id === id)!;
      arrastar(ev, (dx) =>
        mudar((ed) => ({
          ...ed,
          legendas: ed.legendas && {
            ...ed.legendas,
            frases: ed.legendas.frases.map((f) => {
              if (f.id !== id) return f;
              if (lado === "meio") { const ini = Math.max(0, f0.inicio + dx); return { ...f, inicio: ini, fim: ini + (f0.fim - f0.inicio) }; }
              if (lado === "esq") return { ...f, inicio: Math.min(Math.max(0, f0.inicio + dx), f0.fim - 0.2) };
              return { ...f, fim: Math.max(f0.inicio + 0.2, f0.fim + dx) };
            }),
          },
        })),
      );
      return;
    }
    const x0 = (e[lista] as { id: string; inicio: number; duracao: number; corteIni?: number; midia?: { duracao: number } }[]).find((x) => x.id === id)!;
    arrastar(ev, (dx) =>
      mudar((ed) => ({
        ...ed,
        [lista]: (ed[lista] as typeof x0[]).map((x) => {
          if (x.id !== id) return x;
          if (lado === "meio") return { ...x, inicio: Math.max(0, x0.inicio + dx) };
          if (lado === "esq") {
            const d = Math.min(Math.max(-x0.inicio, dx), x0.duracao - 0.2);
            const corte = lista === "audios" ? { corteIni: Math.max(0, (x0.corteIni ?? 0) + d) } : {};
            return { ...x, ...corte, inicio: x0.inicio + d, duracao: x0.duracao - d };
          }
          const max = lista === "audios" && x0.midia ? x0.midia.duracao - (x0.corteIni ?? 0) : 3600;
          return { ...x, duracao: Math.min(max, Math.max(0.2, x0.duracao + dx)) };
        }),
      })),
    );
  }

  const bloco = (ativo: boolean, cor: string) => `group absolute top-1 bottom-1 overflow-hidden rounded-md border text-[10px] text-white select-none cursor-grab active:cursor-grabbing ${cor} ${ativo ? "border-white ring-2 ring-primary touch-none" : "border-white/10"}`;
  // No celular as pontas só aparecem no item escolhido, bem largas para o dedo.
  const pontas = (on: (ev: React.PointerEvent, lado: "esq" | "dir") => void, id?: string) =>
    compacto && sel?.id !== id ? null : (
      <>
        <span onPointerDown={(ev) => on(ev, "esq")} className={`absolute inset-y-0 left-0 touch-none cursor-ew-resize ${compacto ? "w-4 bg-white/50 after:absolute after:inset-y-2 after:left-1.5 after:w-0.5 after:rounded after:bg-black/50" : "w-2 bg-white/0 hover:bg-white/40 group-hover:bg-white/20"}`} />
        <span onPointerDown={(ev) => on(ev, "dir")} className={`absolute inset-y-0 right-0 touch-none cursor-ew-resize ${compacto ? "w-4 bg-white/50 after:absolute after:inset-y-2 after:right-1.5 after:w-0.5 after:rounded after:bg-black/50" : "w-2 bg-white/0 hover:bg-white/40 group-hover:bg-white/20"}`} />
      </>
    );
  const linha = (rotulo: string, Icone: React.ComponentType<{ size?: number }>, n: number, conteudo: React.ReactNode) => (
    <div className="relative flex border-b border-white/5" style={{ height: ALT * Math.max(1, n) + 4 }}>
      <div className="sticky left-0 z-10 flex shrink-0 items-start gap-1.5 border-r border-white/10 bg-[#0b1020] px-2 pt-2 text-[10px] font-medium uppercase tracking-wider text-white/50" style={{ width: ROTULO }} title={rotulo} aria-label={rotulo}>
        <Icone size={12} /> {!compacto && rotulo}
      </div>
      <div className="relative" style={{ width: largura }}>{conteudo}</div>
    </div>
  );

  const txt = faixas(e.textos);
  const img = faixas(e.imagens);
  const aud = faixas(e.audios);
  const nTxt = Math.max(1, ...txt.map((x) => x.faixa + 1));
  const nImg = Math.max(1, ...img.map((x) => x.faixa + 1));
  const nAud = Math.max(1, ...aud.map((x) => x.faixa + 1));
  const passoRegua = pxs > 60 ? 1 : pxs > 25 ? 2 : pxs > 12 ? 5 : 10;

  return (
    <div ref={caixa} className="relative h-full overflow-auto bg-[#070b17] text-white" onPointerDown={(ev) => { if (ev.target === ev.currentTarget) onSel(null); }}>
      <div style={{ width: largura + ROTULO }} className="relative">
        {/* Régua */}
        <div className="sticky top-0 z-20 flex h-6 border-b border-white/10 bg-[#0b1020]">
          <div className="sticky left-0 z-10 shrink-0 border-r border-white/10 bg-[#0b1020]" style={{ width: ROTULO }} />
          <div className="relative cursor-pointer touch-none" style={{ width: largura }} onPointerDown={clicarRegua}>
            {Array.from({ length: Math.ceil(total / passoRegua) + 1 }, (_, i) => i * passoRegua).map((s) => (
              <span key={s} className="absolute top-0 h-full border-l border-white/15 pl-1 text-[9px] leading-6 text-white/40" style={{ left: s * pxs }}>{fmt(s)}</span>
            ))}
          </div>
        </div>

        {linha(t.trilhas.textos, Type, nTxt, txt.map(({ x, faixa }) => (
          <div key={x.id} onPointerDown={(ev) => arrastarItem(ev, "textos", x.id, "meio")} className={bloco(sel?.id === x.id, "bg-violet-600/80")} style={{ left: x.inicio * pxs, width: Math.max(8, x.duracao * pxs), top: faixa * ALT + 2, height: ALT - 4 }}>
            <span className="block truncate px-2 pt-1 font-medium">{x.texto}</span>
            {pontas((ev, l) => arrastarItem(ev, "textos", x.id, l), x.id)}
          </div>
        )))}
        {e.legendas && linha(t.trilhas.legendas, Captions, 1, e.legendas.frases.map((f) => (
          <div key={f.id} onPointerDown={(ev) => arrastarItem(ev, "frases", f.id, "meio")} className={bloco(sel?.id === f.id, "bg-amber-600/80")} style={{ left: f.inicio * pxs, width: Math.max(6, (f.fim - f.inicio) * pxs), top: 2, height: ALT - 4 }}>
            <span className="block truncate px-1.5 pt-1">{f.texto}</span>
            {pontas((ev, l) => arrastarItem(ev, "frases", f.id, l), f.id)}
          </div>
        )))}
        {linha(t.trilhas.imagens, ImageIcon, nImg, img.map(({ x, faixa }) => (
          <div key={x.id} onPointerDown={(ev) => arrastarItem(ev, "imagens", x.id, "meio")} className={bloco(sel?.id === x.id, "bg-pink-600/80")} style={{ left: x.inicio * pxs, width: Math.max(8, x.duracao * pxs), top: faixa * ALT + 2, height: ALT - 4 }}>
            <span className="block truncate px-2 pt-1">{x.midia.nome}</span>
            {pontas((ev, l) => arrastarItem(ev, "imagens", x.id, l), x.id)}
          </div>
        )))}
        {linha(t.trilhas.video, Film, 1.4, pos.length ? pos.map(({ clipe: c, inicio }) => (
          <div key={c.id} onPointerDown={(ev) => arrastarClipe(ev, c.id, "meio")} className={bloco(sel?.id === c.id, c.cartao ? "bg-sky-700" : "bg-blue-700/90")} style={{ left: inicio * pxs, width: Math.max(8, durClipe(c) * pxs - 2), height: ALT * 1.4 - 4 }}>
            {c.transicao !== "corte" && <span className="absolute left-0 top-0 h-2 w-2 rounded-br bg-white/80" />}
            <span className="block truncate px-2 pt-1 font-medium">{c.cartao ? t.telaFinal : c.midia.nome}</span>
            <span className="block px-2 text-white/60">{durClipe(c).toFixed(1)} s{c.velocidade !== 1 ? ` · ${c.velocidade}×` : ""}</span>
            {pontas((ev, l) => arrastarClipe(ev, c.id, l), c.id)}
          </div>
        )) : <p className="px-3 pt-4 text-[11px] text-white/40">{t.linhaVazia}</p>)}
        {linha(t.trilhas.audio, Music, nAud, aud.map(({ x, faixa }) => (
          <div key={x.id} onPointerDown={(ev) => arrastarItem(ev, "audios", x.id, "meio")} className={bloco(sel?.id === x.id, "bg-emerald-700/85")} style={{ left: x.inicio * pxs, width: Math.max(8, x.duracao * pxs), top: faixa * ALT + 2, height: ALT - 4 }}>
            <span className="block truncate px-2 pt-1">{x.midia.nome}</span>
            {pontas((ev, l) => arrastarItem(ev, "audios", x.id, l), x.id)}
          </div>
        )))}

        {/* Agulha */}
        <div className="pointer-events-none absolute bottom-0 top-0 z-30" style={{ left: ROTULO + tempo * pxs }}>
          <div className="absolute -left-[5px] top-0 h-3 w-[11px] rounded-b bg-red-500" />
          <div className="h-full w-px bg-red-500" />
        </div>
      </div>
    </div>
  );
}
