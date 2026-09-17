"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Globe, Paperclip, ArrowUp, Square, Columns3, Zap, Brain } from "lucide-react";
import AuraMark from "@/components/brand/AuraMark";
import ProviderMark from "@/components/ui/ProviderMark";
import ModelMenu from "./ModelMenu";
import { getModel } from "@/lib/models";
import { cn } from "@/lib/utils";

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
}

function ModeLabel({ mode }: { mode: string }) {
  if (mode === "fast")
    return (
      <>
        <Zap size={14} className="text-primary" /> Fast
      </>
    );
  if (mode === "think")
    return (
      <>
        <Brain size={14} className="text-primary" /> Think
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
      <AuraMark size={14} /> Aura Auto
    </>
  );
}

export default function Composer({ value, onChange, onSend, onStop, busy, mode, onModeChange, autoFocus, placeholder = "Ask Aura anything…" }: Props) {
  const router = useRouter();
  const ref = useRef<HTMLTextAreaElement>(null);
  const [menu, setMenu] = useState(false);
  const [hint, setHint] = useState<string | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = Math.min(el.scrollHeight, 240) + "px";
  }, [value]);

  useEffect(() => {
    if (!hint) return;
    const t = setTimeout(() => setHint(null), 1800);
    return () => clearTimeout(t);
  }, [hint]);

  const canSend = value.trim().length > 0 && !busy;
  const soonBtn = "flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] text-muted transition-colors hover:bg-white/[0.06] hover:text-text";

  return (
    <div className="relative rounded-3xl border border-white/[0.12] bg-surface/70 shadow-field transition-[border-color,box-shadow] focus-within:border-primary/50 focus-within:shadow-glow">
      <label htmlFor="composer" className="sr-only">
        Message Aura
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
        placeholder={placeholder}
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
              mode === "auto" ? "border-primary/30 bg-aura-soft text-text" : "border-white/[0.12] bg-white/[0.03] text-text hover:bg-white/[0.06]",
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

        <button type="button" onClick={() => setHint("File analysis is coming soon")} className={soonBtn} title="Attach a file (coming soon)">
          <Paperclip size={15} /> <span className="hidden sm:inline">Attach</span>
        </button>
        <button type="button" onClick={() => setHint("Web search is coming soon")} className={soonBtn} title="Search the web (coming soon)">
          <Globe size={15} /> <span className="hidden sm:inline">Web</span>
        </button>
        <button
          type="button"
          onClick={() => router.push(value.trim() ? `/app/compare?q=${encodeURIComponent(value.trim().slice(0, 4000))}` : "/app/compare")}
          className={soonBtn}
          title="Compare this question across models"
        >
          <Columns3 size={15} /> <span className="hidden sm:inline">Compare</span>
        </button>

        <div className="flex-1" />

        {busy ? (
          <button
            type="button"
            onClick={onStop}
            aria-label="Stop generating"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.15] text-text transition-colors hover:bg-white/[0.06]"
          >
            <Square size={14} />
          </button>
        ) : (
          <button
            type="button"
            onClick={onSend}
            disabled={!canSend}
            aria-label="Send"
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
