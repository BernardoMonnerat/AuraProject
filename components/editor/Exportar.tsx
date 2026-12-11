"use client";

import { useEffect, useRef, useState } from "react";
import { AlertTriangle, Check, Download, Loader2, Save, X } from "lucide-react";
import Button from "@/components/ui/Button";
import { exportar } from "@/lib/editor/exportar";
import { duracaoTotal, type Edicao } from "@/lib/editor/modelo";
import type { Marca } from "@/lib/editor/desenhar";
import type { EditorTexto } from "@/lib/editor/texto";

/** Janela de exportar: monta o MP4 no navegador, deixa baixar e guardar na galeria do Studio. */
export default function Exportar({
  t, e, marcas, marcaDagua, podeGuardar, lang, onClose, enviarArquivo,
}: {
  t: EditorTexto; e: Edicao; marcas: Marca[]; marcaDagua: boolean; podeGuardar: boolean; lang: "pt" | "en"; onClose: () => void;
  enviarArquivo: (f: Blob, tipo: string, destino: "exportado") => Promise<{ caminho: string } | null>;
}) {
  const T = t.exp;
  const [altura, setAltura] = useState<720 | 1080>(1080);
  const [estado, setEstado] = useState<"pronto" | "rodando" | "feito" | "erro">("pronto");
  const [progresso, setProgresso] = useState(0);
  const [etapa, setEtapa] = useState("som");
  const [arquivo, setArquivo] = useState<{ blob: Blob; url: string } | null>(null);
  const [guardado, setGuardado] = useState<"nao" | "indo" | "sim">("nao");
  const [erro, setErro] = useState<string | null>(null);
  const cancelado = useRef(false);
  const suporta = typeof window !== "undefined" && "VideoEncoder" in window && "OffscreenCanvas" in window;

  useEffect(() => () => { cancelado.current = true; if (arquivo) URL.revokeObjectURL(arquivo.url); }, [arquivo]);

  async function comecar() {
    if (!e.clipes.length && !e.textos.length) return setErro(T.vazio);
    setErro(null);
    setEstado("rodando");
    cancelado.current = false;
    try {
      const blob = await exportar(e, {
        altura, fps: 30, marcas, marcaDagua,
        aoProgredir: (p, et) => { setProgresso(p); setEtapa(et); },
        cancelado: () => cancelado.current,
      });
      setArquivo({ blob, url: URL.createObjectURL(blob) });
      setEstado("feito");
    } catch (err) {
      if ((err as Error).message === "cancelado") return setEstado("pronto");
      console.error(err);
      setErro((err as Error).message === "sem_codificador" ? T.navegador : T.falhou);
      setEstado("erro");
    }
  }
  async function guardar() {
    if (!arquivo) return;
    setGuardado("indo");
    const r = await enviarArquivo(arquivo.blob, "video/mp4", "exportado");
    if (!r) return setGuardado("nao");
    const g = await fetch("/api/studio/editor/guardar", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ caminho: r.caminho, titulo: e.titulo, formato: e.formato, duracao: duracaoTotal(e), lang }) });
    setGuardado(g.ok ? "sim" : "nao");
    if (g.ok) window.dispatchEvent(new Event("aura:studio"));
  }
  const nome = `${(e.titulo || "video").replace(/[^\p{L}\p{N} _-]/gu, "").trim().replace(/\s+/g, "-").toLowerCase() || "video"}.mp4`;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={T.titulo}>
      <button type="button" aria-label="Fechar" onClick={() => { if (estado !== "rodando") onClose(); }} className="absolute inset-0 bg-[#020617]/80 backdrop-blur-sm" />
      <div className="relative w-full max-w-md rounded-t-3xl border border-line bg-bg p-5 shadow-elev sm:rounded-3xl sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold">{T.titulo}</h2>
            <p className="mt-1 text-sm text-muted">{T.desc}</p>
          </div>
          {estado !== "rodando" && <button type="button" onClick={onClose} aria-label="Fechar" className="rounded-lg p-1.5 text-muted hover:bg-ink/5"><X size={18} /></button>}
        </div>

        {!suporta ? (
          <p className="mt-5 flex gap-2 rounded-xl bg-amber-500/10 p-3 text-sm"><AlertTriangle size={16} className="mt-0.5 shrink-0 text-amber-500" />{T.navegador}</p>
        ) : estado === "rodando" ? (
          <div className="mt-6">
            <p className="flex items-center gap-2 text-sm"><Loader2 size={15} className="animate-spin text-primary" /> {T.etapas[etapa]} · {Math.round(progresso * 100)}%</p>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-ink/10"><div className="h-full rounded-full bg-aura-gradient transition-[width]" style={{ width: `${Math.round(progresso * 100)}%` }} /></div>
            <p className="mt-2 text-[11px] text-muted">{T.tempo}</p>
            <Button variant="secondary" className="mt-4" onClick={() => { cancelado.current = true; }}>{T.cancelar}</Button>
          </div>
        ) : estado === "feito" && arquivo ? (
          <div className="mt-5 space-y-3">
            <p className="flex items-center gap-1.5 text-sm font-medium text-emerald-600 dark:text-emerald-400"><Check size={16} /> {T.pronto} · {(arquivo.blob.size / 1_048_576).toFixed(1)} MB</p>
            <video src={arquivo.url} controls playsInline className="max-h-64 w-full rounded-xl bg-black" />
            <div className="flex flex-wrap gap-2">
              <a href={arquivo.url} download={nome} className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-medium text-white hover:opacity-90"><Download size={15} /> {T.baixar}</a>
              {podeGuardar && (
                <Button variant="secondary" onClick={guardar} disabled={guardado !== "nao"}>
                  {guardado === "indo" ? <Loader2 size={15} className="animate-spin" /> : guardado === "sim" ? <Check size={15} /> : <Save size={15} />}
                  {guardado === "indo" ? T.guardando : guardado === "sim" ? T.guardado : T.guardar}
                </Button>
              )}
            </div>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            <div>
              <p className="mb-1.5 text-xs font-medium">{T.qualidade}</p>
              <div className="flex gap-2">
                {([720, 1080] as const).map((a) => (
                  <button key={a} type="button" aria-pressed={altura === a} onClick={() => setAltura(a)} className={`flex-1 rounded-xl border px-3 py-2 text-xs ${altura === a ? "border-primary bg-primary/10" : "border-line text-muted"}`}>{a === 720 ? T.q720 : T.q1080}</button>
                ))}
              </div>
            </div>
            {marcaDagua && <p className="text-[11px] text-muted">{t.marcaDagua}</p>}
            {erro && <p className="text-xs text-red-500" role="alert">{erro}</p>}
            <Button className="w-full" onClick={comecar}>{T.comecar}</Button>
          </div>
        )}
      </div>
    </div>
  );
}
