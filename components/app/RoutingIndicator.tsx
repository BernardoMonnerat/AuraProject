"use client";

import AuraMark from "@/components/brand/AuraMark";
import ProviderMark from "@/components/ui/ProviderMark";
import type { ModelInfo } from "@/lib/stream";

export type RoutingPhase = "analyzing" | "selecting" | "using";

interface Props {
  phase: RoutingPhase;
  model: ModelInfo | null;
  mode?: string;
}

/** The moment Aura chooses: three quiet lines, then the answer. */
export default function RoutingIndicator({ phase, model, mode }: Props) {
  const text =
    phase === "analyzing"
      ? "Analyzing your request…"
      : phase === "selecting"
        ? "Choosing the best intelligence…"
        : model
          ? mode === "manual"
            ? `Using ${model.label}`
            : `Aura selected ${model.label}`
          : "Connecting…";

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
