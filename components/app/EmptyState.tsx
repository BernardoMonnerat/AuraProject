"use client";

import { Lightbulb, Globe, Columns3, FileText, PenLine, Wrench } from "lucide-react";
import { AuraCore } from "@/components/brand/AuraMark";
import { CONSTELLATION } from "@/lib/providers";
import ProviderMark from "@/components/ui/ProviderMark";

export interface Suggestion {
  label: string;
  hint: string;
  prompt?: string;
  href?: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}

export const SUGGESTIONS: Suggestion[] = [
  { label: "Build a strategy", hint: "Positioning, plan, next steps", prompt: "Help me build a strategy for ", icon: Lightbulb },
  { label: "Build a website", hint: "Structure and copy for now; the builder is coming", prompt: "Plan the structure and copy for a website about ", icon: Globe },
  { label: "Compare minds", hint: "One question, three answers, one synthesis", href: "/app/compare", icon: Columns3 },
  { label: "Analyze a document", hint: "Paste the text; file upload is coming", prompt: "Analyze this document and tell me what matters:\n\n", icon: FileText },
  { label: "Write content", hint: "Posts, emails, scripts, pages", prompt: "Write ", icon: PenLine },
  { label: "Solve a problem", hint: "Reason it through step by step", prompt: "Help me solve this problem: ", icon: Wrench },
];

interface Props {
  onPick: (s: Suggestion) => void;
}

/** The first screen of a new chat: Aura at the center, the minds around it, six ways to start. */
export default function EmptyState({ onPick }: Props) {
  return (
    <div className="mx-auto flex h-full max-w-chat flex-col items-center justify-center px-5 pb-6 pt-10">
      <AuraCore size={104} />
      <h1 className="mt-6 text-center text-[1.65rem] font-semibold tracking-tightest sm:text-3xl">How can Aura help?</h1>
      <p className="mt-2 max-w-md text-center text-[15px] text-muted">One question. Aura brings the right mind — or several.</p>
      <div className="mt-4 flex items-center gap-1.5" aria-label="Models Aura works with">
        {CONSTELLATION.map((p) => (
          <ProviderMark key={p} provider={p} size={20} />
        ))}
      </div>

      <div className="mt-8 grid w-full gap-2 sm:grid-cols-3">
        {SUGGESTIONS.map((s) => (
          <button
            key={s.label}
            onClick={() => onPick(s)}
            className="group flex items-start gap-3 rounded-2xl border border-line bg-white/[0.02] px-3.5 py-3 text-left transition-colors hover:border-white/[0.16] hover:bg-white/[0.04] sm:flex-col sm:gap-2.5"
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
