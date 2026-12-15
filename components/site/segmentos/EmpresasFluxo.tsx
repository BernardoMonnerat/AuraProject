"use client";

import { forwardRef, useRef, type ReactNode } from "react";
import { AnimatedBeam } from "@/components/ui/magicui/animated-beam";

export type TextosFluxo = { equipe: string[]; ias: string[]; centro: string; legenda: string };

const No = forwardRef<HTMLDivElement, { children: ReactNode; destaque?: boolean }>(function No({ children, destaque }, ref) {
  return (
    <div
      ref={ref}
      className={
        destaque
          ? "z-10 grid size-20 place-items-center rounded-2xl border border-[#3fae7c]/60 bg-[#0e291f] text-sm font-bold tracking-[0.2em] text-[#f6ead1] shadow-[0_0_50px_-8px_rgba(63,174,124,0.7)]"
          : "z-10 rounded-xl border border-white/10 bg-[#0e201a] px-3 py-2 text-center text-xs font-medium text-white/85 shadow-lg"
      }
    >
      {children}
    </div>
  );
});

/** Equipe → Aura → IAs, com feixes animados (AnimatedBeam da Magic UI). */
export function EmpresasFluxo({ t }: { t: TextosFluxo }) {
  const caixa = useRef<HTMLDivElement>(null);
  const centro = useRef<HTMLDivElement>(null);
  const e0 = useRef<HTMLDivElement>(null);
  const e1 = useRef<HTMLDivElement>(null);
  const e2 = useRef<HTMLDivElement>(null);
  const e3 = useRef<HTMLDivElement>(null);
  const i0 = useRef<HTMLDivElement>(null);
  const i1 = useRef<HTMLDivElement>(null);
  const i2 = useRef<HTMLDivElement>(null);
  const equipe = [e0, e1, e2, e3];
  const ias = [i0, i1, i2];

  return (
    <figure className="relative">
      <div ref={caixa} className="relative flex items-center justify-between gap-4 rounded-3xl border border-white/10 bg-[#081712]/80 p-6 backdrop-blur sm:p-8">
        <div className="flex w-[34%] flex-col gap-3">
          {t.equipe.map((nome, k) => (
            <No key={nome} ref={equipe[k]}>{nome}</No>
          ))}
        </div>
        <No ref={centro} destaque>{t.centro}</No>
        <div className="flex w-[28%] flex-col gap-5">
          {t.ias.map((nome, k) => (
            <No key={nome} ref={ias[k]}>{nome}</No>
          ))}
        </div>
        {equipe.map((r, k) => (
          <AnimatedBeam key={`e${k}`} containerRef={caixa} fromRef={r} toRef={centro} curvature={(k - 1.5) * -18} duration={4} delay={k * 0.4} pathColor="#3fae7c" pathOpacity={0.15} gradientStartColor="#8fd6ae" gradientStopColor="#e3a93f" />
        ))}
        {ias.map((r, k) => (
          <AnimatedBeam key={`i${k}`} containerRef={caixa} fromRef={centro} toRef={r} curvature={(k - 1) * 16} duration={4} delay={1 + k * 0.5} pathColor="#3fae7c" pathOpacity={0.15} gradientStartColor="#e3a93f" gradientStopColor="#8fd6ae" />
        ))}
      </div>
      <figcaption className="mt-3 text-center text-xs text-white/75">{t.legenda}</figcaption>
    </figure>
  );
}
