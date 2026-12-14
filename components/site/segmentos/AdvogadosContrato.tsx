"use client";

import { useEffect, useRef, useState } from "react";
import { useInView } from "motion/react";
import { AlertTriangle } from "lucide-react";
import { Highlighter } from "@/components/ui/magicui/highlighter";
import { BorderBeam } from "@/components/ui/magicui/border-beam";

const OURO = "#d9b36c";
type Textos = {
  contrato: string;
  revisando: string;
  clausulas: { n: string; antes: string; marca: string; depois: string; acao: "highlight" | "underline" | "box" }[];
  divergencia: string;
};

/** Marca as cláusulas uma de cada vez quando o contrato aparece na tela. */
export default function ContratoEmRevisao({ t }: { t: Textos }) {
  const ref = useRef<HTMLDivElement>(null);
  const visto = useInView(ref, { once: true, margin: "-15%" });
  const [passo, setPasso] = useState(0);
  useEffect(() => {
    if (!visto) return;
    const ids = [0, 1, 2, 3].map((i) => setTimeout(() => setPasso(i + 1), 500 + i * 900));
    return () => ids.forEach(clearTimeout);
  }, [visto]);
  const cores = ["rgba(217,179,108,0.55)", "#e0564f", "#5aa9ff"];

  return (
    <div ref={ref} className="relative">
      <div className="absolute -top-4 left-6 z-10 flex items-center gap-2 rounded-full border border-[#d9b36c]/40 bg-[#0b1426] px-3 py-1.5 text-xs text-[#f0dcb0] shadow-lg">
        <span className="relative flex size-2">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-[#d9b36c] opacity-60" />
          <span className="relative inline-flex size-2 rounded-full bg-[#d9b36c]" />
        </span>
        {t.revisando}
        <span className="ml-1 flex -space-x-1.5" aria-hidden>
          {["C", "G", "Gm"].map((l) => (
            <span key={l} className="grid size-5 place-items-center rounded-full border border-[#0b1426] bg-[#1c2a45] text-[8px] font-bold text-white">{l}</span>
          ))}
        </span>
      </div>
      <div className="relative overflow-hidden rounded-2xl bg-[#f6f1e6] p-7 pt-9 text-[#2a2a2a] shadow-[0_40px_80px_-30px_rgba(0,0,0,0.7)] sm:p-9 sm:pt-11">
        <p className="text-center font-[family-name:var(--font-destaque)] text-lg tracking-wide text-[#1d2a44]">{t.contrato}</p>
        <div className="mx-auto mt-2 h-px w-24 bg-[#1d2a44]/30" />
        <div className="mt-6 grid gap-5 text-[13.5px] leading-relaxed">
          {t.clausulas.map((c, i) => (
            <p key={c.n}>
              <strong className="font-semibold text-[#1d2a44]">{c.n}.</strong> {c.antes}
              {passo > i ? (
                <Highlighter action={c.acao} color={cores[i]} strokeWidth={2} padding={2} iterations={1} animationDuration={700}>
                  {c.marca}
                </Highlighter>
              ) : (
                c.marca
              )}
              {c.depois}
            </p>
          ))}
          <div className="space-y-1.5" aria-hidden>
            <div className="h-1.5 w-full rounded bg-[#2a2a2a]/10" />
            <div className="h-1.5 w-5/6 rounded bg-[#2a2a2a]/10" />
            <div className="h-1.5 w-4/6 rounded bg-[#2a2a2a]/10" />
          </div>
        </div>
        <BorderBeam size={120} duration={7} colorFrom={OURO} colorTo="#5aa9ff" borderWidth={2} />
      </div>
      <p
        className={`mt-4 flex items-start gap-2 rounded-xl border border-[#e0564f]/40 bg-[#e0564f]/10 px-4 py-3 text-sm text-[#ffd9d6] transition-all duration-500 ${passo >= 4 ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0"}`}
        aria-live="polite"
      >
        <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
        {t.divergencia}
      </p>
    </div>
  );
}

