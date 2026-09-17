"use client";

import { useEffect, useState } from "react";
import Markdown from "@/components/ui/Markdown";
import { Copy, Check, RefreshCw, Columns3, ThumbsUp, ThumbsDown, Share2, Repeat } from "lucide-react";
import AuraMark from "@/components/brand/AuraMark";
import ProviderMark from "@/components/ui/ProviderMark";
import ModelMenu from "./ModelMenu";
import { createClient } from "@/lib/supabase/client";
import { cn, isUuid } from "@/lib/utils";
import type { ChatMessage } from "@/lib/types";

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
      <div className="flex justify-end">
        <div className="max-w-[85%] whitespace-pre-wrap rounded-3xl rounded-br-lg bg-white/[0.07] px-4 py-3 text-[15px] leading-relaxed">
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
  const meta = message.meta;

  useEffect(() => {
    if (!hint) return;
    const t = setTimeout(() => setHint(null), 1800);
    return () => clearTimeout(t);
  }, [hint]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setHint("Could not copy");
    }
  }

  async function rate(value: "like" | "dislike") {
    if (!isUuid(message.id)) {
      setHint("Feedback is available once the answer finishes");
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

  const iconBtn = "rounded-md p-1.5 text-muted transition-colors hover:bg-white/[0.06] hover:text-text disabled:opacity-40";

  return (
    <div className="group relative">
      <div className="mb-2.5 flex flex-wrap items-center gap-2 text-xs text-muted">
        <span className="flex items-center gap-2">
          <AuraMark size={16} />
          <span className="text-[13px] font-medium text-text">Aura</span>
        </span>
        {meta?.model && (
          <span
            title={meta.reason ?? undefined}
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white/[0.03] py-0.5 pl-0.5 pr-2 text-[11px] text-muted"
          >
            <ProviderMark provider={meta.model.provider} size={16} />
            {meta.mode === "manual" ? `using ${meta.model.label}` : `selected ${meta.model.label}`}
          </span>
        )}
        {meta?.fallback && <span className="rounded-full border border-line px-1.5 py-0.5 text-[10px]">fallback</span>}
      </div>

      <div className={cn("md text-[15.5px]", streaming && "caret")}>
        {message.content ? (
          <Markdown>{message.content}</Markdown>
        ) : (
          <span className="text-muted">…</span>
        )}
      </div>

      {!streaming && (
        <div className="mt-3 flex flex-wrap items-center gap-1">
          <button onClick={copy} className={iconBtn} aria-label="Copy" title="Copy">
            {copied ? <Check size={15} className="text-primary" /> : <Copy size={15} />}
          </button>
          {isLast && onRegenerate && (
            <button onClick={onRegenerate} disabled={busy} className={iconBtn} aria-label="Regenerate" title="Regenerate">
              <RefreshCw size={15} />
            </button>
          )}
          {onCompare && (
            <button onClick={onCompare} className={iconBtn} aria-label="Compare" title="Compare with other models">
              <Columns3 size={15} />
            </button>
          )}
          <button onClick={() => rate("like")} className={cn(iconBtn, rating === "like" && "text-primary")} aria-label="Like" title="Like">
            <ThumbsUp size={15} />
          </button>
          <button onClick={() => rate("dislike")} className={cn(iconBtn, rating === "dislike" && "text-primary")} aria-label="Dislike" title="Dislike">
            <ThumbsDown size={15} />
          </button>
          <button onClick={() => setHint("Share is coming soon")} className={iconBtn} aria-label="Share" title="Share (coming soon)">
            <Share2 size={15} />
          </button>

          {isLast && onTryAnother && (
            <div className="relative ml-1">
              <button
                onClick={() => setMenu((v) => !v)}
                disabled={busy}
                className="flex items-center gap-1.5 rounded-full border border-white/[0.12] px-2.5 py-1.5 text-xs text-text transition-colors hover:bg-white/[0.06] disabled:opacity-40"
              >
                <Repeat size={13} /> Try another mind
              </button>
              {menu && (
                <ModelMenu
                  modelsOnly
                  title="Answer the same question with another mind"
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
          {meta?.latencyMs ? <span className="ml-auto text-[11px] text-muted/60">{(meta.latencyMs / 1000).toFixed(1)}s</span> : null}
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
