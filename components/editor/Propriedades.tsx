"use client";

import { AlignCenter, AlignLeft, AlignRight, Copy, Scissors, Trash2 } from "lucide-react";
import {
  FILTROS, FONTES, TAMANHO, durClipe, type Animacao, type Audio, type Clipe, type Edicao, type EstiloTexto, type FonteTexto, type FormatoEd, type Frase, type Imagem, type Texto,
} from "@/lib/editor/modelo";
import type { Marca } from "@/lib/editor/desenhar";
import type { EditorTexto } from "@/lib/editor/texto";
import type { Selecao } from "./LinhaDoTempo";

const rotulo = "mb-1.5 block text-[10px] font-medium uppercase tracking-wider text-muted";
const chip = (on: boolean) => `rounded-md border px-2 py-1 text-[11px] transition-colors ${on ? "border-primary bg-primary/15 text-text" : "border-line text-muted hover:text-text"}`;
const num = "w-full rounded-md border border-line bg-bg px-2 py-1 text-xs tabular-nums outline-none focus:border-primary";

function Deslizar({ nome, valor, min, max, passo, mudar, sufixo = "" }: { nome: string; valor: number; min: number; max: number; passo: number; mudar: (v: number) => void; sufixo?: string }) {
  return (
    <label className="block">
      <span className={`${rotulo} flex justify-between`}><span>{nome}</span><span className="normal-case tabular-nums text-text">{Math.round(valor * 100) / 100}{sufixo}</span></span>
      <input type="range" min={min} max={max} step={passo} value={valor} onChange={(ev) => mudar(Number(ev.target.value))} className="w-full accent-[var(--color-primary,#2563eb)]" />
    </label>
  );
}
function Opcoes<T extends string | number>({ nome, valor, opcoes, mudar, rotulos }: { nome: string; valor: T; opcoes: readonly T[]; mudar: (v: T) => void; rotulos?: Record<string, string> }) {
  return (
    <div>
      <span className={rotulo}>{nome}</span>
      <div className="flex flex-wrap gap-1">
        {opcoes.map((o) => <button key={String(o)} type="button" aria-pressed={valor === o} onClick={() => mudar(o)} className={chip(valor === o)}>{rotulos?.[String(o)] ?? String(o)}</button>)}
      </div>
    </div>
  );
}
function Tempo({ nome, valor, mudar }: { nome: string; valor: number; mudar: (v: number) => void }) {
  return (
    <label className="block">
      <span className={rotulo}>{nome}</span>
      <input type="number" step={0.1} min={0} value={Math.round(valor * 10) / 10} onChange={(ev) => mudar(Math.max(0, Number(ev.target.value) || 0))} className={num} />
    </label>
  );
}

function EditorEstilo({ t, s, mudar }: { t: EditorTexto; s: EstiloTexto; mudar: (s: EstiloTexto) => void }) {
  return (
    <>
      <Opcoes nome={t.fonte} valor={s.fonte} opcoes={Object.keys(FONTES) as FonteTexto[]} rotulos={t.fontes} mudar={(fonte) => mudar({ ...s, fonte })} />
      <Deslizar nome={t.tamanho} valor={s.tamanho} min={20} max={200} passo={2} mudar={(tamanho) => mudar({ ...s, tamanho })} />
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-1.5 text-xs"><input type="color" value={s.cor} onChange={(ev) => mudar({ ...s, cor: ev.target.value })} className="h-7 w-8 cursor-pointer rounded border border-line" />{t.cor}</label>
        <label className="flex items-center gap-1.5 text-xs">
          <input type="checkbox" checked={!!s.fundo} onChange={(ev) => mudar({ ...s, fundo: ev.target.checked ? "#2563EB" : null })} />{t.comFundo}
          {s.fundo && <input type="color" value={s.fundo} onChange={(ev) => mudar({ ...s, fundo: ev.target.value })} className="h-7 w-8 cursor-pointer rounded border border-line" />}
        </label>
      </div>
      <div className="flex flex-wrap gap-1">
        <button type="button" aria-pressed={s.contorno} onClick={() => mudar({ ...s, contorno: !s.contorno })} className={chip(s.contorno)}>{t.contorno}</button>
        <button type="button" aria-pressed={s.sombra} onClick={() => mudar({ ...s, sombra: !s.sombra })} className={chip(s.sombra)}>{t.sombra}</button>
        <button type="button" aria-pressed={s.maiusculas} onClick={() => mudar({ ...s, maiusculas: !s.maiusculas })} className={chip(s.maiusculas)}>{t.maiusculas}</button>
        {([["left", AlignLeft], ["center", AlignCenter], ["right", AlignRight]] as const).map(([a, I]) => (
          <button key={a} type="button" aria-label={`${t.alinhar} ${a}`} aria-pressed={s.alinhar === a} onClick={() => mudar({ ...s, alinhar: a })} className={chip(s.alinhar === a)}><I size={12} /></button>
        ))}
      </div>
    </>
  );
}

export default function Propriedades({
  t, e, sel, marcas, mudar, comecarMudanca, onDividir, onDuplicar, onApagar,
}: {
  t: EditorTexto; e: Edicao; sel: Selecao; marcas: Marca[]; mudar: (f: (e: Edicao) => Edicao) => void; comecarMudanca: () => void;
  onDividir: () => void; onDuplicar: () => void; onApagar: () => void;
}) {
  // Cada ajuste guarda um passo no "desfazer".
  const m = (f: (e: Edicao) => Edicao) => { comecarMudanca(); mudar(f); };
  const botoes = (dividir: boolean) => (
    <div className="flex gap-1.5 border-t border-line pt-3">
      {dividir && <button type="button" onClick={onDividir} title={t.dividir} className={chip(false)}><Scissors size={12} /></button>}
      <button type="button" onClick={onDuplicar} title={t.duplicar} className={chip(false)}><Copy size={12} /></button>
      <button type="button" onClick={onApagar} title={t.apagarSel} className={`${chip(false)} hover:text-red-500`}><Trash2 size={12} /></button>
    </div>
  );

  if (sel?.tipo === "clipe") {
    const c = e.clipes.find((x) => x.id === sel.id);
    if (!c) return null;
    const set = (d: Partial<Clipe>) => m((ed) => ({ ...ed, clipes: ed.clipes.map((x) => (x.id === c.id ? { ...x, ...d } : x)) }));
    return (
      <div className="space-y-4">
        <p className="truncate text-sm font-medium">{c.cartao ? t.telaFinal : c.midia.nome}</p>
        {c.cartao && (
          <label className="block"><span className={rotulo}>{t.marca}</span>
            <select value={c.cartao.marcaId} onChange={(ev) => set({ cartao: { marcaId: ev.target.value } })} className={num}>{marcas.map((mm) => <option key={mm.id} value={mm.id}>{mm.nome}</option>)}</select>
          </label>
        )}
        {(c.midia.tipo === "imagem" || c.cartao) && <Tempo nome={`${t.duracao} (s)`} valor={c.corteFim} mudar={(v) => set({ corteFim: Math.max(0.3, v) })} />}
        {c.midia.tipo === "video" && !c.cartao && (
          <>
            <div className="grid grid-cols-2 gap-2">
              <Tempo nome={`${t.corte} ▸`} valor={c.corteIni} mudar={(v) => set({ corteIni: Math.min(v, c.corteFim - 0.2) })} />
              <Tempo nome="◂" valor={c.corteFim} mudar={(v) => set({ corteFim: Math.min(c.midia.duracao, Math.max(v, c.corteIni + 0.2)) })} />
            </div>
            <Opcoes nome={t.velocidade} valor={c.velocidade} opcoes={[0.25, 0.5, 1, 1.5, 2, 3] as const} rotulos={{ 0.25: "0,25×", 0.5: "0,5×", 1: "1×", 1.5: "1,5×", 2: "2×", 3: "3×" }} mudar={(velocidade) => set({ velocidade })} />
            <Deslizar nome={t.volume} valor={c.volume} min={0} max={2} passo={0.05} mudar={(volume) => set({ volume })} sufixo="×" />
          </>
        )}
        {!c.cartao && (
          <>
            <Opcoes nome={t.ajuste} valor={c.ajuste} opcoes={["preencher", "caber"] as const} rotulos={t.ajustes} mudar={(ajuste) => set({ ajuste })} />
            <div>
              <span className={rotulo}>{t.filtro}</span>
              <div className="grid grid-cols-4 gap-1">
                {(Object.keys(FILTROS) as Clipe["filtro"][]).map((f) => (
                  <button key={f} type="button" aria-pressed={c.filtro === f} onClick={() => set({ filtro: f })} className={`overflow-hidden rounded-md border text-[10px] ${c.filtro === f ? "border-primary" : "border-line"}`}>
                    <span className="block h-7 bg-gradient-to-br from-amber-300 via-rose-400 to-sky-500" style={{ filter: FILTROS[f] }} />
                    <span className="block py-0.5 text-muted">{t.filtros[f]}</span>
                  </button>
                ))}
              </div>
            </div>
            <Deslizar nome={t.brilho} valor={c.brilho} min={0.5} max={1.5} passo={0.05} mudar={(brilho) => set({ brilho })} />
            <Opcoes nome={t.movimento} valor={c.movimento} opcoes={["nenhum", "aproximar", "afastar", "esquerda", "direita"] as const} rotulos={t.movimentos} mudar={(movimento) => set({ movimento })} />
          </>
        )}
        <Opcoes nome={t.transicao} valor={c.transicao} opcoes={["corte", "preto", "branco", "zoom", "deslizar"] as const} rotulos={t.transicoes} mudar={(transicao) => set({ transicao })} />
        <p className="text-[11px] text-muted">{t.duracao}: {durClipe(c).toFixed(1)} s</p>
        {botoes(true)}
      </div>
    );
  }

  if (sel?.tipo === "texto") {
    const x = e.textos.find((i) => i.id === sel.id);
    if (!x) return null;
    const set = (d: Partial<Texto>) => m((ed) => ({ ...ed, textos: ed.textos.map((i) => (i.id === x.id ? { ...i, ...d } : i)) }));
    return (
      <div className="space-y-4">
        <label className="block"><span className={rotulo}>{t.texto}</span>
          <textarea value={x.texto} rows={3} onChange={(ev) => mudar((ed) => ({ ...ed, textos: ed.textos.map((i) => (i.id === x.id ? { ...i, texto: ev.target.value.slice(0, 300) } : i)) }))} onFocus={comecarMudanca} className={`${num} resize-none text-sm`} />
        </label>
        <EditorEstilo t={t} s={x.estilo} mudar={(estilo) => set({ estilo })} />
        <Opcoes nome={t.animacao} valor={x.animacao} opcoes={["nenhuma", "aparecer", "subir", "zoom", "digitar", "pulsar"] as Animacao[]} rotulos={t.animacoes} mudar={(animacao) => set({ animacao })} />
        <div className="grid grid-cols-2 gap-2">
          <Tempo nome={t.inicio} valor={x.inicio} mudar={(inicio) => set({ inicio })} />
          <Tempo nome={t.duracao} valor={x.duracao} mudar={(duracao) => set({ duracao: Math.max(0.2, duracao) })} />
        </div>
        {botoes(false)}
      </div>
    );
  }

  if (sel?.tipo === "imagem") {
    const x = e.imagens.find((i) => i.id === sel.id);
    if (!x) return null;
    const set = (d: Partial<Imagem>) => m((ed) => ({ ...ed, imagens: ed.imagens.map((i) => (i.id === x.id ? { ...i, ...d } : i)) }));
    return (
      <div className="space-y-4">
        <p className="truncate text-sm font-medium">{x.midia.nome}</p>
        <Deslizar nome={t.largura} valor={x.largura} min={0.05} max={1} passo={0.01} mudar={(largura) => set({ largura })} />
        <Deslizar nome={t.opacidade} valor={x.opacidade} min={0.1} max={1} passo={0.05} mudar={(opacidade) => set({ opacidade })} />
        <Opcoes nome={t.animacao} valor={x.animacao} opcoes={["nenhuma", "aparecer", "subir", "zoom", "pulsar"] as Animacao[]} rotulos={t.animacoes} mudar={(animacao) => set({ animacao })} />
        <div className="grid grid-cols-2 gap-2">
          <Tempo nome={t.inicio} valor={x.inicio} mudar={(inicio) => set({ inicio })} />
          <Tempo nome={t.duracao} valor={x.duracao} mudar={(duracao) => set({ duracao: Math.max(0.2, duracao) })} />
        </div>
        {botoes(false)}
      </div>
    );
  }

  if (sel?.tipo === "audio") {
    const x = e.audios.find((i) => i.id === sel.id);
    if (!x) return null;
    const set = (d: Partial<Audio>) => m((ed) => ({ ...ed, audios: ed.audios.map((i) => (i.id === x.id ? { ...i, ...d } : i)) }));
    return (
      <div className="space-y-4">
        <p className="truncate text-sm font-medium">{x.midia.nome}</p>
        <Deslizar nome={t.volume} valor={x.volume} min={0} max={2} passo={0.05} mudar={(volume) => set({ volume })} sufixo="×" />
        <Deslizar nome={t.entrada} valor={x.entrada} min={0} max={5} passo={0.5} mudar={(entrada) => set({ entrada })} sufixo=" s" />
        <Deslizar nome={t.saida} valor={x.saida} min={0} max={5} passo={0.5} mudar={(saida) => set({ saida })} sufixo=" s" />
        <div className="grid grid-cols-2 gap-2">
          <Tempo nome={t.inicio} valor={x.inicio} mudar={(inicio) => set({ inicio })} />
          <Tempo nome={t.duracao} valor={x.duracao} mudar={(duracao) => set({ duracao: Math.min(x.midia.duracao - x.corteIni, Math.max(0.2, duracao)) })} />
        </div>
        {botoes(false)}
      </div>
    );
  }

  if (sel?.tipo === "frase" && e.legendas) {
    const x = e.legendas.frases.find((f) => f.id === sel.id);
    if (!x) return null;
    const set = (d: Partial<Frase>) => m((ed) => ({ ...ed, legendas: ed.legendas && { ...ed.legendas, frases: ed.legendas.frases.map((f) => (f.id === x.id ? { ...f, ...d } : f)) } }));
    return (
      <div className="space-y-4">
        <label className="block"><span className={rotulo}>{t.texto}</span>
          <textarea value={x.texto} rows={2} onFocus={comecarMudanca} onChange={(ev) => mudar((ed) => ({ ...ed, legendas: ed.legendas && { ...ed.legendas, frases: ed.legendas.frases.map((f) => (f.id === x.id ? { ...f, texto: ev.target.value.slice(0, 120) } : f)) } }))} className={`${num} resize-none text-sm`} />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <Tempo nome={t.inicio} valor={x.inicio} mudar={(inicio) => set({ inicio: Math.min(inicio, x.fim - 0.1) })} />
          <Tempo nome={t.fim} valor={x.fim} mudar={(fim) => set({ fim: Math.max(fim, x.inicio + 0.1) })} />
        </div>
        <p className="text-[11px] text-muted">{t.legEstilo}: {t.abas.legenda}</p>
        {botoes(false)}
      </div>
    );
  }

  // Nada escolhido: ajustes do projeto.
  return (
    <div className="space-y-4">
      <p className="text-sm font-medium">{t.nadaSelecionado}</p>
      <div>
        <span className={rotulo}>{t.formato}</span>
        <div className="grid grid-cols-2 gap-1.5">
          {(Object.keys(TAMANHO) as FormatoEd[]).map((f) => (
            <button key={f} type="button" aria-pressed={e.formato === f} onClick={() => m((ed) => ({ ...ed, formato: f }))} className={`${chip(e.formato === f)} flex flex-col items-center py-2`}>
              <span className="mb-1 block border border-current" style={{ width: (TAMANHO[f].w / Math.max(TAMANHO[f].w, TAMANHO[f].h)) * 22, height: (TAMANHO[f].h / Math.max(TAMANHO[f].w, TAMANHO[f].h)) * 22 }} />
              {f} · {t.formatos[f]}
            </button>
          ))}
        </div>
      </div>
      <label className="flex items-center gap-2 text-xs"><input type="color" value={e.fundo} onChange={(ev) => m((ed) => ({ ...ed, fundo: ev.target.value }))} className="h-7 w-8 cursor-pointer rounded border border-line" />{t.fundo}</label>
      <p className="border-t border-line pt-3 text-[11px] leading-relaxed text-muted">{t.atalhos}</p>
    </div>
  );
}

export { EditorEstilo, Deslizar, Opcoes };
