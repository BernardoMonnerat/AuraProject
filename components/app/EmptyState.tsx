"use client";

import { Lightbulb, Globe, Columns3, FileText, PenLine, Wrench } from "lucide-react";
import { AuraCore } from "@/components/brand/AuraMark";
import { CONSTELLATION } from "@/lib/providers";
import ProviderMark from "@/components/ui/ProviderMark";
import { useT } from "./Idioma";
import type { TextoApp } from "@/lib/app-texto";

export interface Suggestion {
  label: string;
  hint: string;
  prompt?: string;
  href?: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}

type ChaveSugestao = keyof TextoApp["vazio"]["sugestoes"];

const BASE: { chave: ChaveSugestao; href?: string; icon: Suggestion["icon"] }[] = [
  { chave: "estrategia", icon: Lightbulb },
  { chave: "site", icon: Globe },
  { chave: "comparar", href: "/app/compare", icon: Columns3 },
  { chave: "documento", icon: FileText },
  { chave: "escrever", icon: PenLine },
  { chave: "problema", icon: Wrench },
];

/** As seis sugestões da tela inicial, no idioma atual. */
export function sugestoes(t: TextoApp): Suggestion[] {
  return BASE.map(({ chave, href, icon }) => {
    const s = t.vazio.sugestoes[chave];
    return href ? { label: s.label, hint: s.hint, href, icon } : { label: s.label, hint: s.hint, prompt: s.prompt, icon };
  });
}

interface Props {
  onPick: (s: Suggestion) => void;
}

/** The first screen of a new chat: Aura at the center, the minds around it, six ways to start. */
export default function EmptyState({ onPick }: Props) {
  const t = useT();
  return (
    <div className="mx-auto flex h-full max-w-chat flex-col items-center justify-center px-5 pb-6 pt-10">
      <AuraCore size={104} />
      <h1 className="mt-6 text-center text-[1.65rem] font-semibold tracking-tightest sm:text-3xl">{t.vazio.titulo}</h1>
      <p className="mt-2 max-w-md text-center text-[15px] text-muted">{t.vazio.subtitulo}</p>
      <div className="mt-4 flex items-center gap-1.5" aria-label={t.vazio.modelosAria}>
        {CONSTELLATION.map((p) => (
          <ProviderMark key={p} provider={p} size={20} />
        ))}
      </div>

      <div className="mt-8 grid w-full gap-2 sm:grid-cols-3">
        {sugestoes(t).map((s) => (
          <button
            key={s.label}
            onClick={() => onPick(s)}
            className="group flex items-start gap-3 rounded-2xl border border-line bg-ink/[0.02] px-3.5 py-3 text-left transition-colors hover:border-ink/[0.16] hover:bg-ink/[0.04] sm:flex-col sm:gap-2.5"
          >
            <s.icon size={17} className="mt-0.5 shrink-0 text-primary sm:mt-0" />
            <span className="min-w-0">
              <span className="block text-[14px] font-medium text-text">{s.label}</span>
              <span className="mt-0.5 block text-xs leading-snug text-muted">{s.hint}</span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
