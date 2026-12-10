"use client";

import AuraMark from "@/components/brand/AuraMark";
import ProviderMark from "@/components/ui/ProviderMark";
import type { ModelInfo } from "@/lib/stream";
import { useT } from "./Idioma";

export type RoutingPhase = "analyzing" | "selecting" | "using";

interface Props {
  phase: RoutingPhase;
  model: ModelInfo | null;
  mode?: string;
}

/** The moment Aura chooses: three quiet lines, then the answer. */
export default function RoutingIndicator({ phase, model, mode }: Props) {
  const t = useT();
  const text =
    phase === "analyzing"
      ? t.roteamento.analisando
      : phase === "selecting"
        ? t.roteamento.escolhendo
        : model
          ? mode === "manual"
            ? t.roteamento.usando(model.label)
            : t.roteamento.escolheu(model.label)
          : t.roteamento.conectando;

  return (
    <div className="flex items-center gap-3 py-2" role="status" aria-live="polite">
      <AuraMark size={24} glow spinning />
      <div key={text} className="fade-in flex items-center gap-2 text-sm text-muted">
        <span className={phase === "using" ? "text-text" : ""}>{text}</span>
        {phase === "using" && model && <ProviderMark provider={model.provider} size={18} />}
      </div>
    </div>
  );
}
