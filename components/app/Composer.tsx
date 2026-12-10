"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Globe, Paperclip, ArrowUp, Square, Columns3, Zap, Brain } from "lucide-react";
import AuraMark from "@/components/brand/AuraMark";
import ProviderMark from "@/components/ui/ProviderMark";
import ModelMenu from "./ModelMenu";
import { getModel } from "@/lib/models";
import { cn } from "@/lib/utils";
import { useT } from "./Idioma";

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

export default function Composer({ value, onChange, onSend, onStop, busy, mode, onModeChange, autoFocus, placeholder }: Props) {
  const router = useRouter();
  const t = useT();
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
    const id = setTimeout(() => setHint(null), 1800);
    return () => clearTimeout(id);
  }, [hint]);

  const canSend = value.trim().length > 0 && !busy;
  const soonBtn = "flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] text-muted transition-colors hover:bg-ink/[0.06] hover:text-text";

  return (
    <div className="relative rounded-3xl border border-ink/[0.12] bg-surface/70 shadow-field transition-[border-color,box-shadow] focus-within:border-primary/50 focus-within:shadow-glow">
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

        <button type="button" onClick={() => setHint(t.composer.anexarEmBreve)} className={soonBtn} title={t.composer.anexarTitulo}>
          <Paperclip size={15} /> <span className="hidden sm:inline">{t.composer.anexar}</span>
        </button>
        <button type="button" onClick={() => setHint(t.composer.webEmBreve)} className={soonBtn} title={t.composer.webTitulo}>
          <Globe size={15} /> <span className="hidden sm:inline">{t.composer.web}</span>
        </button>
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
