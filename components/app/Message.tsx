"use client";

import { useEffect, useState } from "react";
import Markdown from "@/components/ui/Markdown";
import { Copy, Check, RefreshCw, Columns3, ThumbsUp, ThumbsDown, Share2, Repeat, FileText, Globe, UsersRound, Loader2, ChevronDown } from "lucide-react";
import AuraMark from "@/components/brand/AuraMark";
import ProviderMark from "@/components/ui/ProviderMark";
import ModelMenu from "./ModelMenu";
import { createClient } from "@/lib/supabase/client";
import { cn, isUuid } from "@/lib/utils";
import type { ChatMessage } from "@/lib/types";
import { useIdioma, useT } from "./Idioma";
import { CartaoAcao, textoConexoes } from "./Conexoes";

interface Props {
  message: ChatMessage;
  streaming?: boolean;
  isLast?: boolean;
  busy?: boolean;
  onRegenerate?: () => void;
  onTryAnother?: (modelId: string) => void;
  onCompare?: () => void;
}

export default function Message({ message, streaming, isLast, busy, onRegenerate, onTryAnother, onCompare }: Props) {
  if (message.role === "user") {
    return (
      <div className="flex flex-col items-end gap-1.5">
        {message.meta?.anexos?.length ? (
          <div className="flex max-w-[85%] flex-wrap justify-end gap-1.5">
            {message.meta.anexos.map((n, i) => (
              <span key={i} className="inline-flex max-w-[220px] items-center gap-1.5 rounded-xl border border-line bg-ink/[0.04] px-2.5 py-1 text-xs text-muted">
                <FileText size={12} className="shrink-0 text-primary" /> <span className="truncate">{n}</span>
              </span>
            ))}
          </div>
        ) : null}
        <div className="max-w-[85%] whitespace-pre-wrap rounded-3xl rounded-br-lg bg-ink/[0.07] px-4 py-3 text-[15px] leading-relaxed">
          {message.content}
        </div>
      </div>
    );
  }
  return <AssistantMessage {...{ message, streaming, isLast, busy, onRegenerate, onTryAnother, onCompare }} />;
}

function AssistantMessage({ message, streaming, isLast, busy, onRegenerate, onTryAnother, onCompare }: Props) {
  const [copied, setCopied] = useState(false);
  const [rating, setRating] = useState<"like" | "dislike" | null>(null);
  const [menu, setMenu] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const [verEquipe, setVerEquipe] = useState(false);
  const meta = message.meta;
  const t = useT();
  const tc = textoConexoes(useIdioma());
  /** Motivo da escolha, traduzido a partir do modo/categoria (o servidor manda em inglês). */
  const motivo = !meta?.reason
    ? undefined
    : meta.mode === "fast"
      ? t.roteamento.modoFast
      : meta.mode === "think"
        ? t.roteamento.modoThink
        : meta.mode === "manual"
          ? t.roteamento.modoManual
          : (meta.category && t.roteamento.motivo[meta.category]) || meta.reason;

  useEffect(() => {
    if (!hint) return;
    const id = setTimeout(() => setHint(null), 1800);
    return () => clearTimeout(id);
  }, [hint]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setHint(t.mensagem.naoCopiou);
    }
  }

  async function rate(value: "like" | "dislike") {
    if (!isUuid(message.id)) {
      setHint(t.mensagem.avaliarDepois);
      return;
    }
    const next = rating === value ? null : value;
    setRating(next);
    const supabase = createClient();
    const { data: userData } = await supabase.auth.getUser();
    const userId = userData.user?.id;
    if (!userId) return;
    if (next === null) {
      await supabase.from("feedback").delete().eq("message_id", message.id);
    } else {
      await supabase
        .from("feedback")
        .upsert({ user_id: userId, message_id: message.id, rating: next }, { onConflict: "user_id,message_id" });
    }
  }

  const iconBtn = "rounded-md p-1.5 text-muted transition-colors hover:bg-ink/[0.06] hover:text-text disabled:opacity-40";

  return (
    <div className="group relative">
      <div className="mb-2.5 flex flex-wrap items-center gap-2 text-xs text-muted">
        <span className="flex items-center gap-2">
          <AuraMark size={16} />
          <span className="text-[13px] font-medium text-text">Aura</span>
        </span>
        {meta?.model && (
          <span
            title={motivo}
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-ink/[0.03] py-0.5 pl-0.5 pr-2 text-[11px] text-muted"
          >
            <ProviderMark provider={meta.model.provider} size={16} />
            {meta.mode === "manual" ? t.mensagem.usando(meta.model.label) : t.mensagem.escolheu(meta.model.label)}
            {meta.mode === "auto" && meta.nivel && <span className="text-muted/80">· {t.roteamento.nivel[meta.nivel]}</span>}
          </span>
        )}
        {meta?.equipe && (
          <button
            type="button"
            onClick={() => setVerEquipe((v) => !v)}
            aria-expanded={verEquipe}
            className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-[11px] text-text/90 hover:bg-primary/15"
          >
            <UsersRound size={11} className="text-primary" /> {t.equipe.nome}
            {meta.equipe.revisor && <span className="text-muted">· {meta.equipe.revisor}</span>}
            <ChevronDown size={11} className={cn("transition-transform", verEquipe && "rotate-180")} />
          </button>
        )}
        {meta?.fallback && <span className="rounded-full border border-line px-1.5 py-0.5 text-[10px]">{t.mensagem.reserva}</span>}
        {(meta?.web || meta?.fontes?.length) && (
          <span className="inline-flex items-center gap-1 rounded-full border border-primary/30 bg-primary/10 px-2 py-0.5 text-[11px] text-text/90">
            <Globe size={11} className="text-primary" /> {t.novo.mensagem.buscouWeb}
          </span>
        )}
      </div>

      {meta?.equipe && (verEquipe || (streaming && !message.content)) && (
        <div className="fade-in mb-3 rounded-2xl border border-line bg-ink/[0.03] px-3.5 py-3 text-[13px]">
          <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-muted">{t.equipe.resumo}</p>
          <ul className="space-y-1 text-muted">
            <li>
              <span className="text-primary">✓</span> {t.equipe.passoEntendeu}
              {meta.equipe.entendi && <span className="block pl-4 text-text/80">{t.equipe.entendi} {meta.equipe.entendi}</span>}
            </li>
            {meta.equipe.revisor && (
              <li>
                <span className="text-primary">✓</span> {t.equipe.passoRevisou(meta.equipe.revisor, meta.equipe.nota)}
              </li>
            )}
            {meta.equipe.revisor && !streaming && (
              <li>
                <span className="text-primary">✓</span> {meta.equipe.ajustes?.length ? t.equipe.passoAjustes(meta.equipe.ajustes.length) : t.equipe.passoAprovou}
                {meta.equipe.ajustes?.length ? (
                  <ul className="mt-1 list-disc space-y-0.5 pl-8 text-[12px] text-muted">
                    {meta.equipe.ajustes.map((a, i) => (
                      <li key={i}>{a}</li>
                    ))}
                  </ul>
                ) : null}
              </li>
            )}
          </ul>
        </div>
      )}

      {streaming && meta?.etapa && (
        <div role="status" className="fade-in mb-3 inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/[0.07] px-3 py-1.5 text-[13px]">
          <Loader2 size={14} className="animate-spin text-primary" />
          {meta.etapa.tipo === "conector" ? tc.consultando(meta.etapa.revisor) : meta.etapa.tipo === "revisando" ? t.equipe.revisando(meta.etapa.revisor) : t.equipe.reescrevendo(meta.etapa.revisor)}
        </div>
      )}

      <div className={cn("md text-[15.5px]", streaming && "caret")}>
        {message.content ? (
          <Markdown>{message.content}</Markdown>
        ) : (
          <span className="text-muted">…</span>
        )}
      </div>

      {meta?.conexoesFalharam && <p className="mt-2 text-xs text-amber-500">{tc.falhouUsar(meta.conexoesFalharam)}</p>}
      {meta?.acoes?.map((a) => (
        <CartaoAcao key={a.token} acao={a} />
      ))}

      {meta?.fontes?.length ? (
        <div className="mt-3">
          <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-muted">{t.novo.mensagem.fontes}</p>
          <ol className="flex flex-wrap gap-1.5">
            {meta.fontes.map((f, i) => {
              let dominio = f.url;
              try {
                dominio = new URL(f.url).hostname.replace(/^www\./, "");
              } catch {
                /* mantém a URL */
              }
              return (
                <li key={f.url}>
                  <a
                    href={f.url}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    title={f.titulo || f.url}
                    className="inline-flex max-w-[260px] items-center gap-1.5 rounded-lg border border-line bg-ink/[0.03] px-2 py-1 text-xs text-muted transition-colors hover:border-primary/40 hover:text-text"
                  >
                    <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded bg-primary/15 text-[10px] text-primary">{i + 1}</span>
                    <span className="truncate">{f.titulo || dominio}</span>
                    <span className="shrink-0 text-muted">{dominio}</span>
                  </a>
                </li>
              );
            })}
          </ol>
        </div>
      ) : null}

      {!streaming && (
        <div className="mt-3 flex flex-wrap items-center gap-1">
          <button onClick={copy} className={iconBtn} aria-label={t.mensagem.copiar} title={t.mensagem.copiar}>
            {copied ? <Check size={15} className="text-primary" /> : <Copy size={15} />}
          </button>
          {isLast && onRegenerate && (
            <button onClick={onRegenerate} disabled={busy} className={iconBtn} aria-label={t.mensagem.gerarDeNovo} title={t.mensagem.gerarDeNovo}>
              <RefreshCw size={15} />
            </button>
          )}
          {onCompare && (
            <button onClick={onCompare} className={iconBtn} aria-label={t.mensagem.comparar} title={t.mensagem.compararTitulo}>
              <Columns3 size={15} />
            </button>
          )}
          <button onClick={() => rate("like")} className={cn(iconBtn, rating === "like" && "text-primary")} aria-label={t.mensagem.gostei} title={t.mensagem.gostei}>
            <ThumbsUp size={15} />
          </button>
          <button onClick={() => rate("dislike")} className={cn(iconBtn, rating === "dislike" && "text-primary")} aria-label={t.mensagem.naoGostei} title={t.mensagem.naoGostei}>
            <ThumbsDown size={15} />
          </button>
          <button onClick={() => setHint(t.mensagem.compartilharEmBreve)} className={iconBtn} aria-label={t.mensagem.compartilhar} title={t.mensagem.compartilharTitulo}>
            <Share2 size={15} />
          </button>

          {isLast && onTryAnother && (
            <div className="relative ml-1">
              <button
                onClick={() => setMenu((v) => !v)}
                disabled={busy}
                className="flex items-center gap-1.5 rounded-full border border-ink/[0.12] px-2.5 py-1.5 text-xs text-text transition-colors hover:bg-ink/[0.06] disabled:opacity-40"
              >
                <Repeat size={13} /> {t.mensagem.outraIa}
              </button>
              {menu && (
                <ModelMenu
                  modelsOnly
                  title={t.mensagem.outraIaTitulo}
                  value={meta?.model?.id ?? ""}
                  onSelect={(id) => {
                    setMenu(false);
                    onTryAnother(id);
                  }}
                  onClose={() => setMenu(false)}
                />
              )}
            </div>
          )}
          {meta?.latencyMs ? <span className="ml-auto text-[11px] text-muted">{(meta.latencyMs / 1000).toFixed(1)}s</span> : null}
        </div>
      )}

      {hint && (
        <div role="status" className="fade-in absolute -top-8 left-0 rounded-full border border-line bg-elevated px-3 py-1.5 text-xs text-text shadow-elev">
          {hint}
        </div>
      )}
    </div>
  );
}
