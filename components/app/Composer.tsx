"use client";

import BotaoVoz from "@/components/app/BotaoVoz";
import BotaoConectores from "@/components/app/BotaoConectores";
import type { ConectorId } from "@/lib/plugins";
import { juntarTexto } from "@/lib/use-voz";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Globe, Paperclip, ArrowUp, Square, Columns3, Zap, Brain, X, Loader2, FileText, AlertTriangle, UsersRound } from "lucide-react";
import AuraMark from "@/components/brand/AuraMark";
import ProviderMark from "@/components/ui/ProviderMark";
import ModelMenu from "./ModelMenu";
import { getModel } from "@/lib/models";
import { cn } from "@/lib/utils";
import { useT } from "./Idioma";
import { usePlano } from "./Plano";

export type AnexoTela = { id: string; nome: string; estado: "lendo" | "pronto" | "erro"; texto?: string; erro?: string; cortado?: boolean };
const ACEITOS = ".pdf,.docx,.xlsx,.csv,.tsv,.txt,.md,.json,.xml,.html,.js,.jsx,.ts,.tsx,.py,.java,.c,.cpp,.cs,.go,.rb,.php,.sql,.yml,.yaml,.log,.css";

interface Props {
  value: string;
  onChange: (v: string) => void;
  onSend: () => void;
  onStop: () => void;
  busy: boolean;
  mode: string;
  onModeChange: (m: string) => void;
  autoFocus?: boolean;
  placeholder?: string;
  anexos?: AnexoTela[];
  onAnexar?: (arquivos: File[]) => void;
  onRemoverAnexo?: (id: string) => void;
  /** Conectores (planilha, página): o conteúdo entra como anexo. */
  onConectar?: (tipo: ConectorId, url: string) => void;
  web?: boolean;
  onWeb?: (ligada: boolean) => void;
  /** Equipe de IAs (entende, completa e revisa o pedido). Sem onEquipe, o botão não aparece. */
  equipe?: boolean;
  onEquipe?: (ligada: boolean) => void;
}

function ModeLabel({ mode }: { mode: string }) {
  const t = useT();
  if (mode === "fast")
    return (
      <>
        <Zap size={14} className="text-primary" /> {t.modos.fast}
      </>
    );
  if (mode === "think")
    return (
      <>
        <Brain size={14} className="text-primary" /> {t.modos.think}
      </>
    );
  const m = getModel(mode);
  if (m)
    return (
      <>
        <ProviderMark provider={m.provider} size={16} /> {m.label}
      </>
    );
  return (
    <>
      <AuraMark size={14} /> {t.modos.auto}
    </>
  );
}

export default function Composer({ value, onChange, onSend, onStop, busy, mode, onModeChange, autoFocus, placeholder, anexos = [], onAnexar, onRemoverAnexo, onConectar, web = false, onWeb, equipe = true, onEquipe }: Props) {
  const router = useRouter();
  const t = useT();
  const ref = useRef<HTMLTextAreaElement>(null);
  const [menu, setMenu] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const { uso, logado } = usePlano();
  const tn = t.novo.composer;
  const arquivoRef = useRef<HTMLInputElement>(null);
  const lendo = anexos.some((a) => a.estado === "lendo");
  const podeWeb = logado && uso?.plano !== "visitante" && uso?.plano !== undefined;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = Math.min(el.scrollHeight, 240) + "px";
  }, [value]);

  useEffect(() => {
    if (!hint) return;
    const id = setTimeout(() => setHint(null), 1800);
    return () => clearTimeout(id);
  }, [hint]);

  const canSend = value.trim().length > 0 && !busy && !lendo;
  const soonBtn = "flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] text-muted transition-colors hover:bg-ink/[0.06] hover:text-text";

  return (
    <div className="relative rounded-3xl border border-ink/[0.12] bg-surface/70 shadow-field transition-[border-color,box-shadow] focus-within:border-primary/50 focus-within:shadow-glow">
      {anexos.length > 0 && (
        <div className="flex flex-wrap gap-2 px-4 pt-3">
          {anexos.map((a) => (
            <span
              key={a.id}
              title={a.erro ?? (a.cortado ? tn.cortado : a.nome)}
              className={cn(
                "inline-flex max-w-[240px] items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs",
                a.estado === "erro" ? "border-red-400/40 bg-red-400/[0.06] text-red-200" : "border-line bg-ink/[0.04] text-text",
              )}
            >
              {a.estado === "lendo" ? <Loader2 size={13} className="animate-spin text-muted" /> : a.estado === "erro" ? <AlertTriangle size={13} /> : <FileText size={13} className="text-primary" />}
              <span className="truncate">{a.estado === "lendo" ? tn.lendo : a.estado === "erro" ? a.erro : a.nome}</span>
              <button type="button" onClick={() => onRemoverAnexo?.(a.id)} aria-label={tn.removerAnexo(a.nome)} className="rounded p-0.5 text-muted hover:bg-ink/10 hover:text-text">
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
      )}
      <label htmlFor="composer" className="sr-only">
        {t.composer.rotulo}
      </label>
      <textarea
        id="composer"
        ref={ref}
        rows={1}
        value={value}
        autoFocus={autoFocus}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            if (canSend) onSend();
          }
        }}
        placeholder={placeholder ?? t.composer.placeholder}
        className="block max-h-[240px] w-full resize-none bg-transparent px-5 pt-4 text-[16px] leading-relaxed text-text placeholder:text-muted/60 focus:outline-none"
      />
      <div className="flex items-center gap-1 px-2.5 pb-2.5 pt-1.5">
        <div className="relative">
          <button
            type="button"
            onClick={() => setMenu((v) => !v)}
            aria-haspopup="menu"
            aria-expanded={menu}
            className={cn(
              "flex items-center gap-1.5 rounded-full border py-1.5 pl-2 pr-2.5 text-[13px] font-medium transition-colors",
              mode === "auto" ? "border-primary/30 bg-aura-soft text-text" : "border-ink/[0.12] bg-ink/[0.03] text-text hover:bg-ink/[0.06]",
            )}
          >
            <ModeLabel mode={mode} />
            <ChevronDown size={13} className="text-muted" />
          </button>
          {menu && (
            <ModelMenu
              value={mode}
              onSelect={(m) => {
                onModeChange(m);
                setMenu(false);
              }}
              onClose={() => setMenu(false)}
            />
          )}
        </div>

        <input
          ref={arquivoRef}
          type="file"
          multiple
          accept={ACEITOS}
          className="hidden"
          onChange={(e) => {
            const fs = Array.from(e.target.files ?? []);
            e.target.value = "";
            if (fs.length) onAnexar?.(fs);
          }}
        />
        <button
          type="button"
          onClick={() => (logado ? arquivoRef.current?.click() : setHint(tn.anexosSoConta))}
          className={soonBtn}
          title={`${t.composer.anexarTitulo} · ${tn.tiposAceitos}`}
        >
          <Paperclip size={15} /> <span className="hidden sm:inline">{t.composer.anexar}</span>
        </button>
        {onConectar && <BotaoConectores onConectar={onConectar} logado={logado} className={soonBtn} aoBloquear={setHint} />}
        <BotaoVoz onTexto={(x) => onChange(juntarTexto(value, x))} className={soonBtn} rotulo />
        <button
          type="button"
          aria-pressed={web}
          onClick={() => (!logado ? setHint(tn.webSoConta) : !podeWeb ? setHint(tn.webSemPlano) : onWeb?.(!web))}
          className={cn(soonBtn, web && "bg-primary/15 text-text ring-1 ring-primary/40 hover:bg-primary/20")}
          title={web ? tn.webLigada : tn.webDesligada}
        >
          <Globe size={15} className={web ? "text-primary" : undefined} /> <span className="hidden sm:inline">{t.composer.web}</span>
        </button>
        {onEquipe && (
          <button
            type="button"
            aria-pressed={equipe}
            onClick={() => {
              onEquipe(!equipe);
              setHint(equipe ? t.equipe.desligada : t.equipe.ligada);
            }}
            className={cn(soonBtn, equipe && "bg-primary/15 text-text ring-1 ring-primary/40 hover:bg-primary/20")}
            title={equipe ? t.equipe.ligada : t.equipe.desligada}
          >
            <UsersRound size={15} className={equipe ? "text-primary" : undefined} /> <span className="hidden sm:inline">{t.equipe.nome}</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => router.push(value.trim() ? `/app/compare?q=${encodeURIComponent(value.trim().slice(0, 4000))}` : "/app/compare")}
          className={soonBtn}
          title={t.composer.compararTitulo}
        >
          <Columns3 size={15} /> <span className="hidden sm:inline">{t.composer.comparar}</span>
        </button>

        <div className="flex-1" />

        {busy ? (
          <button
            type="button"
            onClick={onStop}
            aria-label={t.composer.parar}
            className="flex h-10 w-10 items-center justify-center rounded-full border border-ink/[0.15] text-text transition-colors hover:bg-ink/[0.06]"
          >
            <Square size={14} />
          </button>
        ) : (
          <button
            type="button"
            onClick={onSend}
            disabled={!canSend}
            aria-label={t.composer.enviar}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-aura-gradient text-white transition-[opacity,transform] hover:brightness-110 disabled:opacity-30"
          >
            <ArrowUp size={17} />
          </button>
        )}
      </div>

      {hint && (
        <div role="status" className="fade-in pointer-events-none absolute -top-10 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full border border-line bg-elevated px-3 py-1.5 text-xs text-text shadow-elev">
          {hint}
        </div>
      )}
    </div>
  );
}
