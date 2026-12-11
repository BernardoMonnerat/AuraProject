"use client";

import { useRef } from "react";
import { BadgeCheck, Captions, FilePlus2, FolderOpen, ImagePlus, Layers, Loader2, Music, Plus, Trash2, Upload, Wand2 } from "lucide-react";
import { FONTES, TEXTOS_PRONTOS, type Edicao, type FonteTexto, type Legendas, type Midia } from "@/lib/editor/modelo";
import type { Marca } from "@/lib/editor/desenhar";
import type { EditorTexto } from "@/lib/editor/texto";
import { Deslizar, EditorEstilo } from "./Propriedades";

export type ItemBiblioteca = { id: string; nome: string; tipo: "video" | "audio"; url: string; caminho: string | null; duracao: number; formato: string; origem: string };
export type Aba = "midia" | "texto" | "legenda" | "audio" | "elementos" | "projetos";
export type EdicaoSalva = { id: string; titulo: string; formato: string; updated_at: string };

const rotulo = "mb-2 block text-[10px] font-medium uppercase tracking-wider text-muted";

export default function Paineis({
  aba, t, lang, e, biblioteca, marcas, edicoes, edicaoId, logado, demo, enviando, legendando, porFrase,
  onEnviar, onClipe, onAudio, onImagem, onTexto, onCartao, onLogo, onLegendaAuto, onFraseManual, mudarLegendas, setPorFrase, onAbrir, onApagarEdicao, onNova,
}: {
  aba: Aba; t: EditorTexto; lang: "pt" | "en"; e: Edicao; biblioteca: ItemBiblioteca[]; marcas: Marca[]; edicoes: EdicaoSalva[]; edicaoId: string | null;
  logado: boolean; demo: boolean; enviando: number | null; legendando: boolean; porFrase: number;
  onEnviar: (f: File, para: "clipe" | "audio" | "imagem") => void; onClipe: (m: Midia) => void; onAudio: (m: Midia) => void; onImagem: (m: Midia) => void;
  onTexto: (id: string) => void; onCartao: (marcaId: string) => void; onLogo: (m: Marca) => void; onLegendaAuto: () => void; onFraseManual: () => void;
  mudarLegendas: (l: Legendas | null) => void; setPorFrase: (n: number) => void; onAbrir: (id: string) => void; onApagarEdicao: (id: string) => void; onNova: () => void;
}) {
  const arquivo = useRef<HTMLInputElement>(null);
  const destino = useRef<"clipe" | "audio" | "imagem">("clipe");
  const escolher = (para: "clipe" | "audio" | "imagem", aceita: string) => {
    destino.current = para;
    arquivo.current!.accept = aceita;
    arquivo.current!.click();
  };
  const botaoEnviar = (para: "clipe" | "audio" | "imagem", aceita: string, texto = t.enviarArquivo) => (
    <button type="button" disabled={enviando !== null} onClick={() => escolher(para, aceita)} className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-line px-3 py-3 text-xs text-muted transition-colors hover:border-primary/50 hover:text-text disabled:opacity-60">
      {enviando !== null ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />} {enviando !== null ? t.enviando(enviando) : texto}
    </button>
  );
  const midiaDe = (i: ItemBiblioteca): Midia => ({ url: i.url, caminho: i.caminho, nome: i.nome, tipo: i.tipo, duracao: i.duracao });
  const videos = biblioteca.filter((i) => i.tipo === "video");
  const audios = biblioteca.filter((i) => i.tipo === "audio");

  return (
    <div className="space-y-5 p-3">
      <input ref={arquivo} type="file" className="hidden" onChange={(ev) => { const f = ev.target.files?.[0]; if (f) onEnviar(f, destino.current); ev.target.value = ""; }} />

      {aba === "midia" && (
        <>
          <div>
            <span className={rotulo}>{t.doComputador}</span>
            {botaoEnviar("clipe", "video/mp4,video/quicktime,video/webm,image/png,image/jpeg,image/webp")}
            <p className="mt-1.5 text-[10px] text-muted">{t.arquivoDica}</p>
            {(!logado || demo) && <p className="mt-1 text-[10px] text-amber-600 dark:text-amber-300">{t.semConta}</p>}
          </div>
          <div>
            <span className={rotulo}>{t.doStudio}</span>
            {videos.length === 0 ? (
              <p className="text-xs text-muted">{t.bibliotecaVazia}</p>
            ) : (
              <ul className="grid grid-cols-2 gap-2">
                {videos.map((v) => (
                  <li key={v.id}>
                    <button type="button" onClick={() => onClipe(midiaDe(v))} title={v.nome} className="group relative block aspect-video w-full overflow-hidden rounded-lg border border-line bg-black">
                      <video src={v.url} preload="metadata" muted playsInline className="h-full w-full object-cover opacity-90" />
                      <span className="absolute inset-0 grid place-items-center bg-black/50 opacity-0 transition-opacity group-hover:opacity-100"><Plus size={18} className="text-white" /></span>
                      {v.origem === "completo" && <span className="absolute left-1 top-1 rounded bg-primary px-1 text-[9px] text-white"><Layers size={9} className="inline" /> {t.completo}</span>}
                      <span className="absolute bottom-0 right-0 rounded-tl bg-black/70 px-1 text-[9px] text-white">{Math.round(v.duracao)}s</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}

      {aba === "texto" && (
        <div>
          <span className={rotulo}>{t.textosProntos}</span>
          <div className="grid grid-cols-2 gap-2">
            {TEXTOS_PRONTOS.map((p) => (
              <button key={p.id} type="button" onClick={() => onTexto(p.id)} className="grid h-16 place-items-center rounded-lg border border-line bg-[#0b1020] px-1 text-center text-white transition-colors hover:border-primary/60">
                <span style={{ fontFamily: FONTES[(p.estilo.fonte ?? "moderna") as FonteTexto].familia, fontWeight: FONTES[(p.estilo.fonte ?? "moderna") as FonteTexto].peso, color: p.estilo.cor ?? "#fff", background: p.estilo.fundo ?? undefined, fontSize: 13, padding: p.estilo.fundo ? "2px 6px" : undefined, borderRadius: 4, textTransform: p.estilo.maiusculas ? "uppercase" : undefined }}>
                  {p.nome[lang]}
                </span>
              </button>
            ))}
          </div>
          <p className="mt-2 text-[10px] leading-relaxed text-muted">{t.textoDica}</p>
        </div>
      )}

      {aba === "legenda" && (
        <>
          <div className="rounded-xl border border-primary/40 bg-primary/[0.06] p-3">
            <p className="flex items-center gap-1.5 text-sm font-medium"><Wand2 size={14} className="text-primary" /> {t.legAuto}</p>
            <p className="mt-1 text-[11px] leading-relaxed text-muted">{t.legAutoDesc}</p>
            <button type="button" disabled={legendando || !e.clipes.length} onClick={onLegendaAuto} className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-primary px-3 py-2 text-xs font-medium text-white disabled:opacity-50">
              {legendando ? <Loader2 size={13} className="animate-spin" /> : <Captions size={13} />} {legendando ? t.legGerando : t.legGerar}
            </button>
            {demo && <p className="mt-1.5 text-[10px] text-muted">{t.legDemo}</p>}
            <div className="mt-2"><Deslizar nome={t.legPalavras} valor={porFrase} min={1} max={6} passo={1} mudar={setPorFrase} /></div>
          </div>
          <button type="button" onClick={onFraseManual} className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-line px-3 py-2 text-xs text-muted hover:text-text"><Plus size={13} /> {t.legManual}</button>
          {e.legendas && (
            <div className="space-y-3">
              <span className={rotulo}>{t.legEstilo} · {t.frases(e.legendas.frases.length)}</span>
              <EditorEstilo t={t} s={e.legendas.estilo} mudar={(estilo) => mudarLegendas({ ...e.legendas!, estilo })} />
              <label className="flex items-center gap-2 text-xs">
                <input type="checkbox" checked={!!e.legendas.destaque} onChange={(ev) => mudarLegendas({ ...e.legendas!, destaque: ev.target.checked ? "#FACC15" : null })} />
                {t.legDestaque}
                {e.legendas.destaque && <input type="color" value={e.legendas.destaque} onChange={(ev) => mudarLegendas({ ...e.legendas!, destaque: ev.target.value })} className="h-6 w-7 cursor-pointer rounded border border-line" />}
              </label>
              <Deslizar nome={t.legPosicao} valor={e.legendas.y} min={0.1} max={0.92} passo={0.01} mudar={(y) => mudarLegendas({ ...e.legendas!, y })} />
              <button type="button" onClick={() => mudarLegendas(null)} className="text-[11px] text-muted hover:text-red-500">{t.legApagar}</button>
            </div>
          )}
        </>
      )}

      {aba === "audio" && (
        <>
          <div>
            <span className={rotulo}>{t.doComputador}</span>
            {botaoEnviar("audio", "audio/mpeg,audio/mp4,audio/x-m4a,audio/wav,audio/ogg,audio/webm")}
            <p className="mt-1.5 text-[10px] leading-relaxed text-muted">{t.audioDica}</p>
          </div>
          <div>
            <span className={rotulo}>{t.doStudioAudio}</span>
            {audios.length === 0 ? <p className="text-xs text-muted">{t.semAudios}</p> : (
              <ul className="space-y-1.5">
                {audios.map((a) => (
                  <li key={a.id}>
                    <button type="button" onClick={() => onAudio(midiaDe(a))} className="flex w-full items-center gap-2 rounded-lg border border-line px-2.5 py-2 text-left text-xs hover:border-primary/50">
                      <Music size={13} className="shrink-0 text-primary" /><span className="truncate">{a.nome}</span><span className="ml-auto shrink-0 text-muted">{Math.round(a.duracao)}s</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}

      {aba === "elementos" && (
        <>
          <p className="text-[11px] leading-relaxed text-muted">{t.marcaDesc}</p>
          {marcas.length === 0 ? <p className="text-xs text-muted">{t.semMarcas}</p> : (
            <ul className="space-y-2">
              {marcas.map((m) => (
                <li key={m.id} className="rounded-xl border border-line p-2.5">
                  <div className="flex items-center gap-2">
                    <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-lg" style={{ background: m.cor2 }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {m.logo ? <img src={m.logo} alt="" className="h-full w-full object-contain" /> : <span className="h-1.5 w-4 rounded-full" style={{ background: m.cor }} />}
                    </span>
                    <span className="truncate text-sm font-medium">{m.nome}</span>
                  </div>
                  <div className="mt-2 flex gap-1.5">
                    {m.logo && <button type="button" onClick={() => onLogo(m)} className="flex-1 rounded-md border border-line px-2 py-1.5 text-[11px] text-muted hover:text-text"><ImagePlus size={11} className="mr-1 inline" />{t.logoPorCima}</button>}
                    <button type="button" onClick={() => onCartao(m.id)} className="flex-1 rounded-md border border-line px-2 py-1.5 text-[11px] text-muted hover:text-text"><BadgeCheck size={11} className="mr-1 inline" />{t.telaFinal}</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div>
            <span className={rotulo}>{t.imagemPorCima}</span>
            {botaoEnviar("imagem", "image/png,image/jpeg,image/webp")}
          </div>
        </>
      )}

      {aba === "projetos" && (
        <>
          <button type="button" onClick={onNova} className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-line px-3 py-2 text-xs hover:border-primary/50"><FilePlus2 size={13} /> {t.novoProjeto}</button>
          {edicoes.length === 0 ? <p className="text-xs text-muted">{t.semProjetos}</p> : (
            <ul className="space-y-1.5">
              {edicoes.map((x) => (
                <li key={x.id} className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-xs ${x.id === edicaoId ? "border-primary/60 bg-primary/[0.06]" : "border-line"}`}>
                  <button type="button" onClick={() => onAbrir(x.id)} className="flex min-w-0 flex-1 items-center gap-2 text-left">
                    <FolderOpen size={13} className="shrink-0 text-primary" />
                    <span className="min-w-0"><span className="block truncate font-medium">{x.titulo}</span><span className="block text-[10px] text-muted">{x.formato} · {new Date(x.updated_at).toLocaleString(lang === "en" ? "en-US" : "pt-BR", { dateStyle: "short", timeStyle: "short" })}</span></span>
                  </button>
                  <button type="button" onClick={() => onApagarEdicao(x.id)} aria-label={t.apagar} className="rounded p-1 text-muted hover:text-red-500"><Trash2 size={12} /></button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
