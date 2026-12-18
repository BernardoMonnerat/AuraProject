"use client";

import { useEffect, useRef } from "react";
import { Zap, Brain, Check } from "lucide-react";
import AuraMark from "@/components/brand/AuraMark";
import ProviderMark from "@/components/ui/ProviderMark";
import { modelosVisiveis, nivelDaIa, type Nivel } from "@/lib/models";
import { Lock } from "lucide-react";
import { usePlano } from "./Plano";
import { useT } from "./Idioma";
import { cn } from "@/lib/utils";
import { OpcaoEconomia } from "./Economia";

interface Props {
  value: string;
  onSelect: (mode: string) => void;
  onClose: () => void;
  title?: string;
  /** hide presets (used by "Try another model") */
  modelsOnly?: boolean;
  align?: "left" | "right";
}

const NIVEIS: Nivel[] = ["top", "medio", "leve"];

const PRESETS = [
  { id: "fast", Icon: Zap },
  { id: "think", Icon: Brain },
] as const;

/** The mode/model selector. Aura Auto is the primary choice; manual control is one level below it. */
export default function ModelMenu({ value, onSelect, onClose, title, modelsOnly = false, align = "left" }: Props) {
  const { uso } = usePlano();
  const ref = useRef<HTMLDivElement>(null);
  const t = useT();

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return (
    <div
      ref={ref}
      role="menu"
      className={cn(
        "fade-in absolute bottom-full z-30 mb-2 w-[360px] max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-2xl border border-line bg-elevated shadow-elev",
        align === "left" ? "left-0" : "right-0",
      )}
    >
      {title && <p className="px-4 pb-1 pt-3 text-xs text-muted">{title}</p>}

      {!modelsOnly && (
        <div className="p-1.5">
          <button
            role="menuitemradio"
            aria-checked={value === "auto"}
            onClick={() => onSelect("auto")}
            className={cn(
              "flex w-full items-center gap-3 rounded-xl border p-3 text-left transition-colors",
              value === "auto" ? "border-primary/40 bg-aura-soft" : "border-transparent hover:bg-ink/[0.04]",
            )}
          >
            <AuraMark size={26} glow={value === "auto"} />
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-2 text-sm font-medium">
                {t.modos.auto}
                <span className="rounded-full bg-primary/15 px-1.5 py-0.5 text-[10px] font-medium text-primary">{t.menuModelos.recomendado}</span>
              </span>
              <span className="mt-0.5 block text-xs leading-snug text-muted">{t.menuModelos.autoDesc}</span>
            </span>
            {value === "auto" && <Check size={15} className="text-primary" />}
          </button>

          {uso?.logado && <OpcaoEconomia aoLigar={() => value !== "auto" && onSelect("auto")} />}
          <div className="mt-1 grid grid-cols-2 gap-1">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                role="menuitemradio"
                aria-checked={value === p.id}
                onClick={() => onSelect(p.id)}
                className={cn(
                  "flex items-start gap-2.5 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-ink/[0.05]",
                  value === p.id && "bg-ink/[0.06]",
                )}
              >
                <p.Icon size={15} className="mt-0.5 text-primary" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium">{t.modos[p.id]}</span>
                  <span className="block text-[11px] leading-snug text-muted">{p.id === "fast" ? t.modos.fastDesc : t.modos.thinkDesc}</span>
                </span>
              </button>
            ))}
          </div>
          <div className="mx-2 mt-1.5 h-px bg-ink/[0.08]" />
        </div>
      )}

      <p className="px-4 pb-1 pt-1.5 text-xs text-muted">{modelsOnly ? t.menuModelos.ias : t.menuModelos.escolherVoce}</p>
      <div className="max-h-[272px] space-y-0.5 overflow-y-auto px-1.5 pb-1.5">
        {NIVEIS.map((nivel) => (
          <div key={nivel} role="group" aria-label={t.menuModelos.nivel[nivel]}>
            <p className="px-2.5 pb-0.5 pt-2 text-[11px] font-medium text-text/80">{t.menuModelos.nivel[nivel]}</p>
        {modelosVisiveis().filter((m) => nivelDaIa(m) === nivel).map((m) => {
          // IAs top (premium) só com plano pago e cota do mês disponível; o clique leva ao próximo passo.
          const travada = m.premium && Boolean(uso) && !uso!.premium;
          const destino = !uso?.logado ? "/login?next=/app" : uso.premiumEsgotado ? "/app/settings#pacote" : "/app/upgrade";
          return (
          <button
            key={m.id}
            role="menuitemradio"
            aria-checked={value === m.id}
            title={travada ? (uso?.premiumEsgotado ? t.novo.barra.premiumEsgotado : "Pro") : undefined}
            onClick={() => (travada ? (window.location.href = destino) : onSelect(m.id))}
            className={cn(
              "flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-ink/[0.05]",
              value === m.id && "bg-ink/[0.06]",
            )}
          >
            <ProviderMark provider={m.provider} size={26} />
            <span className="min-w-0 flex-1">
              <span className="flex items-baseline gap-1.5 text-sm">
                <span className="font-medium">{m.label}</span>
                <span className="text-[11px] text-muted">{m.providerLabel}</span>
              </span>
              <span className="block truncate text-[11px] text-muted">{t.modelos.forca[m.id] ?? m.strength}</span>
            </span>
            {travada ? (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-primary/30 bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary">
                <Lock size={10} /> Pro
              </span>
            ) : (
              value === m.id && <Check size={14} className="shrink-0 text-primary" />
            )}
          </button>
          );
        })}
          </div>
        ))}
      </div>
      <p className="border-t border-line px-4 py-2 text-[10px] leading-snug text-muted">{t.modelos.aviso}</p>
    </div>
  );
}
