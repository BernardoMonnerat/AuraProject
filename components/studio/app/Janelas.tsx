"use client";

import BotaoVoz from "@/components/app/BotaoVoz";
import { juntarTexto } from "@/lib/use-voz";
import { useRef, useState } from "react";
import { Check, Copy, Gift, Loader2, Palette, Trash2, X } from "lucide-react";
import Button from "@/components/ui/Button";
import { CREDITOS_INDICACAO, MODELOS_STUDIO, VERSAO_FINAL, creditosDoVideo, creditosProjeto, creditosReformatar, modeloStudio, type Formato } from "@/lib/studio";
import { STUDIO_TEXTO } from "@/lib/studio-texto";
import type { LangBase as Lang } from "@/lib/idiomas";
import PainelExtras from "./PainelExtras";
import { EXTRAS_VAZIOS, extrasApi, type ExtrasEd, type Marca, type Video } from "./tipos";

export function Janela({ titulo, onClose, children, largura = "max-w-lg" }: { titulo: string; onClose: () => void; children: React.ReactNode; largura?: string }) {
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={titulo}>
      <button type="button" aria-label="Fechar" onClick={onClose} className="fade-in absolute inset-0 bg-[#06100d]/75 backdrop-blur-sm" />
      <div className={`fade-up relative max-h-[92dvh] w-full ${largura} overflow-y-auto rounded-t-3xl border border-line bg-bg p-5 shadow-elev sm:rounded-3xl sm:p-6`}>
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 className="text-lg font-semibold tracking-tight">{titulo}</h2>
          <button type="button" onClick={onClose} aria-label="Fechar" className="rounded-lg p-1.5 text-muted hover:bg-ink/5 hover:text-text"><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

const campo = "mt-1 w-full rounded-xl border border-line bg-bg px-3 py-2 text-sm outline-none focus:border-primary";

/** Kit da marca: lista, cria e apaga. */
export function JanelaMarcas({ lang, marcas, limite, onClose, onMudou }: { lang: Lang; marcas: Marca[]; limite: number; onClose: () => void; onMudou: () => void }) {
  const t = STUDIO_TEXTO[lang].app;
  const [nome, setNome] = useState("");
  const [contato, setContato] = useState("");
  const [cor, setCor] = useState("#c01f35");
  const [cor2, setCor2] = useState("#0f2c22");
  const [logo, setLogo] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const arquivo = useRef<HTMLInputElement>(null);

  function lerLogo(f: File | undefined) {
    if (!f) return;
    if (f.size > 1_000_000) return setErro(t.erros.imagem_grande);
    const r = new FileReader();
    r.onload = () => setLogo(String(r.result));
    r.readAsDataURL(f);
  }
  async function salvar() {
    setErro(null);
    setSalvando(true);
    try {
      const r = await fetch("/api/studio/marcas", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ nome, contato, cor, cor2, logo }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return setErro(t.erros[j.erro] ?? t.erros.generico);
      setNome("");
      setContato("");
      setLogo(null);
      onMudou();
    } finally {
      setSalvando(false);
    }
  }
  async function apagar(id: string) {
    await fetch(`/api/studio/marcas?id=${id}`, { method: "DELETE" });
    onMudou();
  }

  return (
    <Janela titulo={t.marcasTitulo} onClose={onClose}>
      <p className="text-sm text-muted">{t.marcasDesc(limite)}</p>
      {marcas.length > 0 && (
        <ul className="mt-4 space-y-2">
          {marcas.map((m) => (
            <li key={m.id} className="flex items-center gap-3 rounded-xl border border-line p-2.5">
              <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-lg" style={{ background: m.cor2 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {m.logo ? <img src={m.logo} alt="" className="h-full w-full object-contain" /> : <span className="h-2 w-5 rounded-full" style={{ background: m.cor }} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{m.nome}</span>
                {m.contato && <span className="block truncate text-xs text-muted">{m.contato}</span>}
              </span>
              <button type="button" onClick={() => apagar(m.id)} aria-label={t.apagar} className="rounded-lg p-1.5 text-muted hover:bg-red-500/10 hover:text-red-500"><Trash2 size={15} /></button>
            </li>
          ))}
        </ul>
      )}
      {limite > marcas.length ? (
        <div className="mt-5 space-y-3 border-t border-line pt-4">
          <label className="block text-xs font-medium">{t.marcaNome}<input value={nome} onChange={(e) => setNome(e.target.value.slice(0, 60))} className={campo} /></label>
          <label className="block text-xs font-medium">{t.marcaContato}<input value={contato} onChange={(e) => setContato(e.target.value.slice(0, 80))} className={campo} /></label>
          <div className="flex gap-4">
            <label className="flex items-center gap-2 text-xs font-medium"><input type="color" value={cor} onChange={(e) => setCor(e.target.value)} className="h-8 w-10 cursor-pointer rounded border border-line" />{t.marcaCor}</label>
            <label className="flex items-center gap-2 text-xs font-medium"><input type="color" value={cor2} onChange={(e) => setCor2(e.target.value)} className="h-8 w-10 cursor-pointer rounded border border-line" />{t.marcaCor2}</label>
          </div>
          <div>
            <input ref={arquivo} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => { lerLogo(e.target.files?.[0]); e.target.value = ""; }} />
            <button type="button" onClick={() => arquivo.current?.click()} className="inline-flex items-center gap-2 rounded-xl border border-dashed border-line px-3 py-2 text-xs text-muted hover:text-text">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {logo ? <img src={logo} alt="" className="h-6 w-6 object-contain" /> : <Palette size={14} />} {t.marcaLogo}
            </button>
          </div>
          {erro && <p className="text-xs text-red-500" role="alert">{erro}</p>}
          <Button onClick={salvar} disabled={salvando || !nome.trim()}>{salvando && <Loader2 size={14} className="animate-spin" />}{t.salvarMarca}</Button>
        </div>
      ) : (
        limite > 0 && <p className="mt-4 text-xs text-muted">{t.limiteMarcas}</p>
      )}
    </Janela>
  );
}

/** Indique e ganhe: link com o código da pessoa. */
export function JanelaIndique({ lang, codigo, onClose }: { lang: Lang; codigo: string; onClose: () => void }) {
  const t = STUDIO_TEXTO[lang].app;
  const [copiado, setCopiado] = useState(false);
  const link = `${typeof window !== "undefined" ? window.location.origin : ""}${lang === "en" ? "/en/studio" : "/studio"}?ind=${codigo}`;
  return (
    <Janela titulo={t.indiqueTitulo} onClose={onClose}>
      <div className="flex items-start gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-aura-gradient text-white"><Gift size={18} /></span>
        <p className="text-sm leading-relaxed text-muted">{t.indiqueTexto(CREDITOS_INDICACAO)}</p>
      </div>
      <p className="mt-5 text-xs font-medium">{t.seuLink}</p>
      <div className="mt-1 flex gap-2">
        <input readOnly value={link} className={`${campo} mt-0 font-mono text-xs`} onFocus={(e) => e.target.select()} />
        <Button variant="secondary" onClick={async () => { await navigator.clipboard.writeText(link).catch(() => {}); setCopiado(true); setTimeout(() => setCopiado(false), 2000); }}>
          {copiado ? <Check size={14} /> : <Copy size={14} />} {copiado ? t.copiado : t.copiar}
        </Button>
      </div>
    </Janela>
  );
}

export type AcaoClipe = "versao" | "continuar" | "formato" | "acabamento";

/** Janela de uma ação sobre um clipe pronto: mostra o custo e confirma. */
export function JanelaAcao({
  lang, acao, video, marcas, limiteMarcas, onClose, onFeito, onMarcas, onSemCreditos,
}: {
  lang: Lang; acao: AcaoClipe; video: Video; marcas: Marca[]; limiteMarcas: number; onClose: () => void;
  onFeito: (r: { video?: Video; projeto?: unknown; saldo?: number }) => void; onMarcas: () => void; onSemCreditos: () => void;
}) {
  const t = STUDIO_TEXTO[lang].app;
  const origem = modeloStudio(video.modelo);
  const opcoesVersao = VERSAO_FINAL.map((id) => modeloStudio(id)!).filter((m) => m.id !== video.modelo);
  const [modeloId, setModeloId] = useState<string>(opcoesVersao[0]?.id ?? "seedance-pro");
  const [pedido, setPedido] = useState("");
  const [formato, setFormato] = useState<Formato>(video.formato === "9:16" ? "16:9" : "9:16");
  const [extras, setExtras] = useState<ExtrasEd>({ ...EXTRAS_VAZIOS, telaFinal: marcas.length > 0 });
  const [marcaId, setMarcaId] = useState<string | null>(marcas[0]?.id ?? null);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const m = modeloStudio(acao === "continuar" ? (origem?.id ?? "kling") : modeloId);
  const durCont = m ? (m.duracoes.includes(5) ? 5 : m.duracoes[0]) : 5;
  const ex = extrasApi(extras);
  const custo =
    acao === "formato"
      ? creditosReformatar(video.duracao)
      : acao === "acabamento"
        ? creditosProjeto([], { ...ex, telaFinal: ex.telaFinal && !!marcaId }, 1)
        : m
          ? creditosDoVideo(m, acao === "versao" ? (m.duracoes.includes(video.duracao) ? video.duracao : m.duracoes[m.duracoes.length - 1]) : durCont, m.som && video.som)
          : 0;

  async function confirmar() {
    setErro(null);
    setEnviando(true);
    try {
      const acabamento = acao === "acabamento";
      const r = await fetch(acabamento ? "/api/studio/projeto" : "/api/studio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          acabamento
            ? { acabamento: video.id, extras: ex, marcaId: ex.telaFinal ? marcaId : null, lang }
            : { acao, origem: video.id, origemTipo: "clipe", modelo: acao === "versao" ? modeloId : origem?.id, formato, pedido, duracao: durCont, som: video.som, lang },
        ),
      });
      const j = await r.json().catch(() => ({}));
      if (r.status === 402) {
        onSemCreditos();
        return setErro(t.semCreditos(j.precisa ?? custo, j.saldo ?? 0));
      }
      if (!r.ok) return setErro(t.erros[j.erro] ?? t.erros.generico);
      onFeito(j);
      onClose();
    } catch {
      setErro(t.erros.generico);
    } finally {
      setEnviando(false);
    }
  }

  const chip = (ativo: boolean) => `rounded-lg border px-2.5 py-1.5 text-xs ${ativo ? "border-primary bg-primary/15" : "border-line text-muted hover:text-text"}`;
  return (
    <Janela titulo={t.acoes[acao]} onClose={onClose}>
      <p className="text-sm text-muted">{t.acoesDesc[acao]}</p>
      <div className="mt-4 space-y-3">
        {acao === "versao" && (
          <div className="flex flex-wrap gap-1.5">
            {opcoesVersao.map((o) => (
              <button key={o.id} type="button" aria-pressed={modeloId === o.id} onClick={() => setModeloId(o.id)} className={chip(modeloId === o.id)}>{o.nome}</button>
            ))}
          </div>
        )}
        {acao === "continuar" && (
          <label className="block text-xs font-medium">
            {t.oQueAcontece}
            <textarea value={pedido} onChange={(e) => setPedido(e.target.value.slice(0, 600))} rows={3} placeholder={t.oQueAconteceEx} className={`${campo} resize-none`} />
            <BotaoVoz onTexto={(x) => setPedido((v) => juntarTexto(v, x).slice(0, 600))} className="mt-1 px-1.5 py-1 text-xs" tamanho={14} rotulo />
          </label>
        )}
        {acao === "formato" && (
          <div className="flex flex-wrap gap-1.5">
            {(["9:16", "16:9", "1:1"] as Formato[]).filter((f) => f !== video.formato).map((f) => (
              <button key={f} type="button" aria-pressed={formato === f} onClick={() => setFormato(f)} className={chip(formato === f)}>{t.formatos[f]} <span className="text-muted">{f}</span></button>
            ))}
          </div>
        )}
        {acao === "acabamento" && (
          <PainelExtras lang={lang} extras={extras} setExtras={setExtras} marcas={marcas} marcaId={marcaId} setMarcaId={setMarcaId} limiteMarcas={limiteMarcas} temFala={false} onMarcas={onMarcas} />
        )}
      </div>
      {erro && <p className="mt-3 text-xs text-red-500" role="alert">{erro}</p>}
      <div className="mt-5 flex items-center justify-between gap-3">
        <span className="text-sm text-muted">{t.custo(custo)}</span>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={onClose}>{t.cancelar}</Button>
          <Button onClick={confirmar} disabled={enviando || custo === 0}>{enviando && <Loader2 size={14} className="animate-spin" />}{t.confirmar}</Button>
        </div>
      </div>
      {acao === "versao" && <p className="mt-3 text-[11px] text-muted">{MODELOS_STUDIO.length} IAs · {origem?.nome ?? video.modelo} → {modeloStudio(modeloId)?.nome}</p>}
    </Janela>
  );
}
