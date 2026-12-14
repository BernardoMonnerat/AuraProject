"use client";

import BotaoVoz from "@/components/app/BotaoVoz";
import { juntarTexto } from "@/lib/use-voz";
import { useState } from "react";
import { Coins, ImagePlus, Loader2, Plus, RotateCcw, Sparkles, Trash2, Wand2, X } from "lucide-react";
import Button from "@/components/ui/Button";
import {
  CENAS_MAX, CENAS_MIN, MODELOS_STUDIO, OCASIOES, creditosProjeto, duracaoProxima, modeloDaOcasiao, modeloStudio,
  type Formato, type ModeloStudioId, type OcasiaoId,
} from "@/lib/studio";
import { STUDIO_TEXTO } from "@/lib/studio-texto";
import type { LangBase as Lang } from "@/lib/idiomas";
import PainelExtras from "./PainelExtras";
import { EXTRAS_VAZIOS, extrasApi, type CenaEd, type ExtrasEd, type Marca, type ProjetoP } from "./tipos";

const chave = () => Math.random().toString(36).slice(2);
const OCASIOES_CENA = OCASIOES.filter((o) => o.id !== "auto");

/**
 * Vídeo completo: a pessoa diz o objetivo, a Aura monta o roteiro em cenas (cada uma na melhor IA),
 * a pessoa revisa, escolhe legenda/voz/música/tela final e gera tudo de uma vez.
 */
export default function EditorCompleto({
  lang, objetivo, setObjetivo, foto, onFoto, tirarFoto, formato, setFormato, marcas, limiteMarcas, saldo, logado, demo,
  onCriado, onSemCreditos, onMarcas,
}: {
  lang: Lang; objetivo: string; setObjetivo: (s: string) => void; foto: string | null; onFoto: () => void; tirarFoto: () => void;
  formato: Formato; setFormato: (f: Formato) => void; marcas: Marca[]; limiteMarcas: number; saldo: number; logado: boolean; demo: boolean;
  onCriado: (p: ProjetoP, saldo?: number) => void; onSemCreditos: () => void; onMarcas: () => void;
}) {
  const t = STUDIO_TEXTO[lang].app;
  const [segundos, setSegundos] = useState<15 | 30>(15);
  const [titulo, setTitulo] = useState("");
  const [cenas, setCenas] = useState<CenaEd[] | null>(null);
  const [extras, setExtras] = useState<ExtrasEd>(EXTRAS_VAZIOS);
  const [marcaId, setMarcaId] = useState<string | null>(null);
  const [melhorar, setMelhorar] = useState(true);
  const [montando, setMontando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const temFala = !!cenas?.some((c) => c.ocasiao === "fala");
  const marca = marcaId ?? marcas[0]?.id ?? null;
  const ex = { ...extrasApi(extras, temFala), telaFinal: extras.telaFinal && !!marca };
  const custo = cenas ? creditosProjeto(cenas, ex) : 0;
  const falta = logado && !demo && custo > saldo;

  async function montar() {
    if (objetivo.trim().length < 5 || montando) return;
    setErro(null);
    setMontando(true);
    try {
      const r = await fetch("/api/studio/roteiro", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ objetivo: objetivo.trim(), temFoto: !!foto, segundos, lang }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.roteiro) {
        // Sem conta ou sem a IA de texto: começa com 3 cenas para a pessoa preencher.
        if (j.erro && j.erro !== "conta") return setErro(t.erros[j.erro] ?? t.erros.generico);
        setTitulo(objetivo.slice(0, 60));
        setCenas((["reels", "produto", "cinema"] as OcasiaoId[]).map((o) => ({ chave: chave(), ocasiao: o, modelo: modeloDaOcasiao(o, !!foto && o === "produto"), pedido: "", duracao: 5, usaFoto: !!foto && o === "produto" })));
        return;
      }
      setTitulo(j.roteiro.titulo);
      setCenas(j.roteiro.cenas.map((c: Omit<CenaEd, "chave">) => ({ ...c, chave: chave(), modelo: (modeloStudio(c.modelo)?.id ?? modeloDaOcasiao(c.ocasiao, c.usaFoto)) as ModeloStudioId })));
      setExtras((e) => ({ ...e, narracaoOn: !!j.roteiro.narracao, narracao: j.roteiro.narracao ?? "", musicaOn: !!j.roteiro.musica, musica: j.roteiro.musica ?? "" }));
    } catch {
      setErro(t.erros.generico);
    } finally {
      setMontando(false);
    }
  }

  function mudarCena(k: string, d: Partial<CenaEd>) {
    setCenas((cs) =>
      cs!.map((c) => {
        if (c.chave !== k) return c;
        const n = { ...c, ...d };
        if (d.ocasiao) n.modelo = modeloDaOcasiao(d.ocasiao, n.usaFoto);
        n.duracao = duracaoProxima(n.modelo, n.duracao);
        return n;
      }),
    );
  }

  async function gerar() {
    if (!cenas || enviando) return;
    if (cenas.some((c) => c.pedido.trim().length < 5)) return setErro(t.erros.cenas);
    setErro(null);
    setEnviando(true);
    try {
      const r = await fetch("/api/studio/projeto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ titulo, formato, cenas: cenas.map(({ chave: _c, ...c }) => c), foto, extras: ex, marcaId: ex.telaFinal ? marca : null, melhorar, lang }),
      });
      const j = await r.json().catch(() => ({}));
      if (r.status === 402) {
        onSemCreditos();
        return setErro(t.semCreditos(j.precisa ?? custo, j.saldo ?? saldo));
      }
      if (!r.ok || !j.projeto) return setErro(t.erros[j.erro] ?? t.erros.generico);
      onCriado(j.projeto, j.saldo);
    } catch {
      setErro(t.erros.generico);
    } finally {
      setEnviando(false);
    }
  }

  const rotulo = "text-[11px] font-medium uppercase tracking-wider text-muted";
  const chip = (ativo: boolean) => `rounded-lg border px-2.5 py-1.5 text-xs ${ativo ? "border-primary bg-primary/15" : "border-line text-muted hover:text-text"}`;

  // Passo 1: objetivo
  if (!cenas) {
    return (
      <div className="mx-auto w-full max-w-2xl space-y-4 p-4">
        <div>
          <p className="text-sm font-medium">{t.objetivo}</p>
          <textarea value={objetivo} onChange={(e) => setObjetivo(e.target.value.slice(0, 800))} rows={4} placeholder={t.objetivoEx} className="mt-2 w-full resize-none rounded-2xl border border-line bg-bg p-3 text-sm leading-relaxed outline-none placeholder:text-muted/50 focus:border-primary/70" />
          <BotaoVoz onTexto={(x) => setObjetivo(juntarTexto(objetivo, x).slice(0, 800))} className="mt-1 px-1.5 py-1 text-xs" tamanho={14} rotulo />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span className={rotulo}>{t.duracaoTotal}</span>
          {([15, 30] as const).map((s) => (
            <button key={s} type="button" aria-pressed={segundos === s} onClick={() => setSegundos(s)} className={chip(segundos === s)}>~{s} s</button>
          ))}
          <span className={`${rotulo} ml-2`}>{t.formato}</span>
          {(["9:16", "16:9", "1:1"] as Formato[]).map((f) => (
            <button key={f} type="button" aria-pressed={formato === f} onClick={() => setFormato(f)} className={chip(formato === f)}>{f}</button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {foto ? (
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-line py-0.5 pl-0.5 pr-1">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={foto} alt="" className="h-7 w-7 rounded-md object-cover" />
              <button type="button" onClick={tirarFoto} aria-label={t.fotoTirar} className="rounded p-0.5 text-muted hover:text-text"><X size={12} /></button>
            </span>
          ) : (
            <button type="button" onClick={onFoto} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line px-2.5 text-xs text-muted hover:text-text"><ImagePlus size={14} /> {t.foto}</button>
          )}
          <Button className="ml-auto" onClick={montar} disabled={montando || objetivo.trim().length < 5}>
            {montando ? <Loader2 size={15} className="animate-spin" /> : <Wand2 size={15} />} {montando ? t.montando : t.montarRoteiro}
          </Button>
        </div>
        {erro && <p className="text-xs text-red-500" role="alert">{erro}</p>}
      </div>
    );
  }

  // Passo 2: roteiro + acabamento
  return (
    <div className="grid gap-4 p-4 xl:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <input value={titulo} onChange={(e) => setTitulo(e.target.value.slice(0, 60))} aria-label={t.roteiro} className="w-full bg-transparent text-base font-semibold outline-none" />
            <p className="text-xs text-muted">{t.roteiroDesc}</p>
          </div>
          <button type="button" onClick={() => { setCenas(null); setErro(null); }} className="inline-flex shrink-0 items-center gap-1 text-xs text-muted hover:text-text"><RotateCcw size={12} /> {t.refazerRoteiro}</button>
        </div>
        <ol className="space-y-2">
          {cenas.map((c, i) => {
            const m = modeloStudio(c.modelo)!;
            return (
              <li key={c.chave} className="rounded-2xl border border-line bg-surface/50 p-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="grid h-6 w-6 place-items-center rounded-full bg-aura-gradient text-[11px] font-semibold text-white">{i + 1}</span>
                  <select value={c.ocasiao} onChange={(e) => mudarCena(c.chave, { ocasiao: e.target.value as OcasiaoId })} aria-label={t.ocasiao} className="rounded-lg border border-line bg-bg px-2 py-1 text-xs">
                    {OCASIOES_CENA.map((o) => <option key={o.id} value={o.id}>{o.nome[lang]}</option>)}
                  </select>
                  <select value={c.modelo} onChange={(e) => mudarCena(c.chave, { modelo: e.target.value as ModeloStudioId })} aria-label={t.trocarIa} className="rounded-lg border border-line bg-bg px-2 py-1 text-xs">
                    {MODELOS_STUDIO.map((mm) => <option key={mm.id} value={mm.id}>{mm.nome}</option>)}
                  </select>
                  <select value={c.duracao} onChange={(e) => mudarCena(c.chave, { duracao: Number(e.target.value) })} aria-label={t.duracao} className="rounded-lg border border-line bg-bg px-2 py-1 text-xs">
                    {m.duracoes.map((d) => <option key={d} value={d}>{d} s</option>)}
                  </select>
                  {foto && (
                    <label className="inline-flex items-center gap-1 text-[11px] text-muted">
                      <input type="checkbox" checked={c.usaFoto} onChange={(e) => mudarCena(c.chave, { usaFoto: e.target.checked })} /> {t.usaFoto}
                    </label>
                  )}
                  {cenas.length > CENAS_MIN && (
                    <button type="button" onClick={() => setCenas(cenas.filter((x) => x.chave !== c.chave))} aria-label={t.tirarCena} className="ml-auto rounded p-1 text-muted hover:text-red-500"><Trash2 size={13} /></button>
                  )}
                </div>
                <textarea value={c.pedido} onChange={(e) => mudarCena(c.chave, { pedido: e.target.value.slice(0, 600) })} rows={2} aria-label={t.cena(i + 1)} className="mt-2 w-full resize-none rounded-xl border border-line bg-bg p-2 text-sm outline-none focus:border-primary/70" />
              </li>
            );
          })}
        </ol>
        {cenas.length < CENAS_MAX && (
          <button type="button" onClick={() => setCenas([...cenas, { chave: chave(), ocasiao: "reels", modelo: "seedance-fast", pedido: "", duracao: 5, usaFoto: false }])} className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-line px-3 py-1.5 text-xs text-muted hover:text-text">
            <Plus size={13} /> {t.novaCena}
          </button>
        )}
      </div>

      <div className="space-y-3">
        <p className={rotulo}>{t.acabamento}</p>
        <PainelExtras lang={lang} extras={extras} setExtras={setExtras} marcas={marcas} marcaId={marca} setMarcaId={setMarcaId} limiteMarcas={limiteMarcas} temFala={temFala} onMarcas={onMarcas} />
        <button type="button" aria-pressed={melhorar} onClick={() => setMelhorar(!melhorar)} className={`flex w-full items-start gap-2 rounded-xl border p-2.5 text-left text-xs ${melhorar ? "border-primary/60 bg-primary/[0.07]" : "border-line"}`}>
          <Wand2 size={15} className={`mt-px ${melhorar ? "text-primary" : "text-muted"}`} />
          <span><span className="block font-medium">{t.melhorar}</span><span className="block text-[11px] text-muted">{t.melhorarDesc}</span></span>
        </button>
        <div className="rounded-2xl border border-line p-3">
          <p className="flex items-center justify-between text-sm">
            <span>{t.total}</span>
            <strong className="inline-flex items-center gap-1 tabular-nums"><Coins size={14} className="text-primary" />{custo} cr</strong>
          </p>
          <p className="mt-0.5 text-[11px] text-muted">{cenas.length} × {lang === "en" ? "scenes" : "cenas"} · ~{cenas.reduce((s, c) => s + c.duracao, 0)} s</p>
          {erro && <p className="mt-2 text-xs text-red-500" role="alert">{erro}</p>}
          {!logado ? (
            <Button className="mt-3 w-full" href="/login?next=/app/studio">{t.criarConta}</Button>
          ) : (
            <Button className="mt-3 w-full" onClick={falta ? onSemCreditos : gerar} disabled={enviando}>
              {enviando ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />} {falta ? t.comprar : t.gerarCompleto}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
