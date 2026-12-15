"use client";

import { useEffect, useRef, useState } from "react";
import { useInView } from "motion/react";
import { AnimatedList } from "@/components/ui/magicui/animated-list";
import { AnimatedCircularProgressBar } from "@/components/ui/magicui/animated-circular-progress-bar";

export type TextosPainel = {
  titulo: string;
  meta: string;
  exemplo: string;
  avisos: { icone: string; titulo: string; texto: string; cor: string }[];
};

/** Painel da semana de estudos: avisos chegando (AnimatedList) e o anel de progresso do plano (Magic UI). */
export function EstudantesPainel({ t }: { t: TextosPainel }) {
  const ref = useRef<HTMLDivElement>(null);
  const visivel = useInView(ref, { once: true, amount: 0.4 });
  const [progresso, setProgresso] = useState(0);

  useEffect(() => {
    if (!visivel) return;
    const id = setTimeout(() => setProgresso(72), 400);
    return () => clearTimeout(id);
  }, [visivel]);

  return (
    <div ref={ref} className="relative rounded-[2rem] border border-white/10 bg-[#311016]/80 p-5 shadow-2xl backdrop-blur sm:p-6">
      <span className="absolute -top-3 right-6 rounded-full bg-[#f5b14c] px-3 py-1 text-[11px] font-semibold text-[#311016]">{t.exemplo}</span>
      <div className="flex items-center gap-5 border-b border-white/10 pb-5">
        <AnimatedCircularProgressBar
          value={progresso}
          gaugePrimaryColor="#f5b14c"
          gaugeSecondaryColor="rgba(255,255,255,0.08)"
          className="size-24 shrink-0 text-xl font-semibold text-[#fde7c2]"
        />
        <div>
          <p className="text-sm font-semibold text-white">{t.titulo}</p>
          <p className="mt-1 text-sm text-white/60">{t.meta}</p>
        </div>
      </div>
      <div className="relative mt-5 h-[300px] overflow-hidden">
        <AnimatedList delay={1600} className="items-stretch">
          {t.avisos.map((a) => (
            <figure key={a.titulo} className="flex items-start gap-3 rounded-2xl bg-white/[0.06] p-3.5 ring-1 ring-white/10">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl text-lg" style={{ background: a.cor }} aria-hidden>
                {a.icone}
              </span>
              <figcaption className="min-w-0">
                <p className="text-sm font-semibold text-white">{a.titulo}</p>
                <p className="mt-0.5 text-[13px] leading-snug text-white/65">{a.texto}</p>
              </figcaption>
            </figure>
          ))}
        </AnimatedList>
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#311016]" />
      </div>
    </div>
  );
}
